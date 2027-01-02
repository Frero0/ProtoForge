#!/usr/bin/env python3
"""Prova dello stack production intero, acceso da zero con tools/production/stack.py e poi eliminato.

Progetto, segreti, certificato e amministratore sono usa e getta. Servono le immagini del commit, le porte 443 e 9443
libere, openssl e circa 4 GiB di memoria disponibile. Un'uscita verso Internet serve solo a provare chi non deve averla:
si apre una connessione a github.com senza inviare nulla. Non stampa segreti, token o codici.

Le fasi si seguono: ognuna usa ciò che la precedente ha lasciato, come nella vita vera dello stack.
"""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
from contextlib import redirect_stdout
import hashlib
import http.client
import http.cookiejar
import importlib.util
import io
import ipaddress
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import socket
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parents[2]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


checks = load('production_checks', 'tools/testing/production-checks.py')
access = load('identity_access', 'tools/testing/identity-access.py')
parity = load('realm_parity', 'tools/testing/realm-parity.py')
stack, Failed, require, ok = checks.stack, checks.Failed, checks.require, checks.ok

PREFIX = 'protoforge-tsk15-b-stack-'
PORT = dict(postgres=5432, rabbitmq=5672, keycloak=8080, inventory=8081, production=8080, quality=8082, maintenance=8083, nginx=8443)
SERVICES = tuple(PORT)
SITE, REALM = 'https://localhost', 'https://localhost/identity/realms/protoforge'
CONSOLE_REALMS = 'https://localhost:9443/identity/realms/'
# Password pubbliche degli utenti di prova dello stack locale.
PEOPLE, PUBLIC_PASSWORD = ('production-demo', 'viewer-demo', 'quality-demo', 'maintenance-demo', 'inventory-demo'), 'demo-local-only'
# Chi ha motivo di parlare con chi: ogni altra coppia deve essere irraggiungibile, in entrambe le direzioni.
TALK = {frozenset(pair) for pair in (
    ('nginx', 'keycloak'), ('nginx', 'production'), ('nginx', 'quality'), ('nginx', 'maintenance'),
    ('keycloak', 'postgres'), ('keycloak', 'production'), ('keycloak', 'quality'), ('keycloak', 'maintenance'), ('keycloak', 'inventory'),
    ('production', 'inventory'), ('production', 'postgres'), ('production', 'rabbitmq'), ('inventory', 'postgres'),
    ('quality', 'production'), ('quality', 'postgres'), ('quality', 'rabbitmq'), ('maintenance', 'postgres'), ('maintenance', 'rabbitmq'))}

# La specifica della commessa (ADR-0012): rete con due soli container, porta di Produzione e unico metodo offerto.
GRPC_NETWORK, GRPC_NAME, GRPC_PORT = 'work-order-specification', 'production-grpc', 9090
GRPC_SERVICE = '/protoforge.production.specification.v1.WorkOrderSpecifications/'
GRPC_METHOD = GRPC_SERVICE + 'GetWorkOrderSpecification'
# AC16-11: secondi concessi alla prima lettura da quando Produzione risponde di nuovo.
RECOVERY = 10


def docker(*arguments):
    result = stack.command('docker', *arguments)
    require(result.returncode == 0, f'docker {arguments[0]} non riuscito')
    return result.stdout


def until(what, condition, seconds):
    deadline = time.monotonic() + seconds
    while not (value := condition()):
        require(time.monotonic() < deadline, f'{what}: non avvenuto in {seconds} secondi')
        time.sleep(1)
    return value


class Lab:
    def __init__(self, folder, commit):
        self.project, self.commit = PREFIX + uuid.uuid4().hex[:8], commit
        self.authority, self.folder = folder / 'autorita', folder / 'segreti'
        self.authority.mkdir()
        # Il ripristino crea un secondo stack: alla fine si eliminano entrambi.
        self.projects = [self.project, self.project + '-ripristinato']
        self.copies = folder / 'copie'
        self.shown = ''
        self.known = set()
        # Per cercarvi i token alla fine: quelli usati, le risposte d'errore e i log dei container eliminati lungo la prova.
        self.tokens, self.refusals, self.old_logs = set(), [], dict.fromkeys(SERVICES, '')
        checks.authority(self.authority)
        self.secure = ssl.create_default_context(cafile=self.authority / 'ca.pem')

    def name(self, service):
        return f'{self.project}-{service}-1'

    def run(self, *arguments, refused=False):
        """Il programma come lo usa una persona. Ciò che scrive si conserva, per cercarvi segreti alla fine."""
        started = time.monotonic()
        result = subprocess.run(**self.program(*arguments), capture_output=True)
        text = result.stdout + result.stderr
        self.shown += text
        require((result.returncode != 0) == refused, f'stack.py {arguments[0]}: esito inatteso {result.returncode}\n{self.clean(text)[-3000:]}')
        return text, time.monotonic() - started

    def program(self, *arguments, project=None):
        where = () if '--segreti' in arguments else ('--segreti', str(self.folder))
        return checks.python('tools/production/stack.py', *arguments, '--progetto', project or self.project, *where)

    def interrupted(self, words, how, *arguments):
        """Avvia il programma e lo interrompe appena scrive certe parole. Restituisce tutto ciò che ha scritto."""
        process = subprocess.Popen(**self.program(*arguments), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        text = ''
        for line in process.stdout:
            text += line
            if words in line:
                process.send_signal(how)
                break
        text += process.communicate(timeout=180)[0]
        self.shown += text
        require(words in text and process.returncode != 0, f'interruzione non riuscita: {self.clean(text)[-600:]}')
        return text

    def start(self, *arguments, refused=False):
        return self.run('avvia', '--autorita', str(self.authority / 'ca.pem'), *arguments, refused=refused)

    def clean(self, text):
        for value in self.secrets().values():
            text = text.replace(value, '***')
        return text

    def secrets(self):
        names = (*stack.RANDOM, stack.SUBJECT, stack.ADMIN)
        found = {name: stack.value_of(self.folder / name) for name in names if (self.folder / name).is_file()}
        return {**found, **{f'valore di prova {n}': value for n, value in enumerate(self.known)}}

    def secret(self):
        self.known.add(value := secrets.token_urlsafe(18))
        return value

    def details(self):
        return {d['Config']['Labels']['com.docker.compose.service']: d for d in json.loads(docker('inspect', *map(self.name, SERVICES)))}

    def healthy(self):
        found = stack.command('docker', 'inspect', '--format', '{{if .State.Running}}{{.State.Health.Status}}{{end}}', *map(self.name, SERVICES))
        return found.stdout.split() == ['healthy'] * len(SERVICES)

    def sql(self, database, text):
        return docker('exec', self.name('postgres'), 'psql', '-U', 'postgres_admin', '-d', database, '-tAc', text).strip()

    def waiting(self, queue):
        """Messaggi in una coda; None se il broker non risponde ancora.

        Le code sono quorum: RabbitMQ aggiorna questo numero ogni 5 secondi. Uno zero può essere vecchio e non dimostra, da solo,
        che un evento sia arrivato: chi lo aspetta guarda anche il suo effetto."""
        found = stack.command('docker', 'exec', self.name('rabbitmq'), 'rabbitmqctl', '-q', 'list_queues', 'name', 'messages')
        return next((int(line.split('\t')[1]) for line in found.stdout.splitlines() if line.startswith(queue + '\t')), None)

    def request(self, address, method='GET', body=None, token=None, headers=None):
        url = urllib.parse.urlparse(address)
        connection = http.client.HTTPSConnection('localhost', url.port or 443, context=self.secure, timeout=20)
        try:
            data = None if body is None else json.dumps(body)
            connection.request(method, url.path + ('?' + url.query if url.query else ''), data,
                               {**({'Content-Type': 'application/json'} if data else {}), **({'Authorization': f'Bearer {token}'} if token else {}), **(headers or {})})
            answer = connection.getresponse()
            content = answer.read()
            if answer.status >= 400:
                self.refusals.append(f'{answer.headers}\n{content.decode(errors="replace")}')
            require(answer.getheader('Strict-Transport-Security') is None, f'HSTS presente in {url.path}')
            return answer.status, json.loads(content) if content and 'json' in (answer.getheader('Content-Type') or '') else content
        finally:
            connection.close()

    def expect(self, status, address, *arguments, **options):
        found, body = self.request(address, *arguments, **options)
        code = f', {body.get("code")}' if isinstance(body, dict) else ''
        require(found == status, f'{urllib.parse.urlparse(address).path}: atteso {status}, ricevuto {found}{code}')
        return body

    def report(self):
        """Stato e ultime righe di ogni container, per capire un errore senza poter entrare: senza segreti, token o codici."""
        listed = [name for project in self.projects for name in stack.command(
            'docker', 'ps', '--all', '--filter', f'label=com.docker.compose.project={project}', '--format', '{{.Names}}').stdout.split()]
        for name in sorted(listed):
            state = stack.command('docker', 'inspect', '--format', '{{.State.Status}}, salute {{if .State.Health}}{{.State.Health.Status}}{{end}}, '
                                  'codice {{.State.ExitCode}}, riavvii {{.RestartCount}}, memoria esaurita {{.State.OOMKilled}}', name).stdout.strip()
            print(f'\n== {name}: {state}')
            log = stack.command('docker', 'logs', '--tail', '40', name)
            print(self.sanitized(log.stdout + log.stderr))

    def sanitized(self, text):
        text = re.sub(r'eyJ[\w-]+\.[\w-]+\.[\w-]*', '***', self.clean(text))
        text = re.sub(r'((?:code|session|token|refresh_token|identity_provider_broker_session)_?[iI]d)="[^"]*"', r'\1="***"', text)
        return re.sub(r'\?[^\s"]+', '?***', text)

    def administrator(self, name, password, realm='protoforge'):
        # Il token si chiede a master sulla porta della console, l'unica che lo offre.
        found = stack.provisioning.Realm(CONSOLE_REALMS + realm, name, password, self.secure)
        issue = found.admin_token
        def remembered(force=False):
            self.tokens.add(token := issue(force))
            return token
        found.admin_token = remembered
        return found

    def logs(self, service):
        result = stack.command('docker', 'logs', self.name(service))
        return self.old_logs[service] + result.stdout + result.stderr

    def keep_logs(self, *services):
        """Da chiamare prima di eliminare un container: con lui sparisce anche il suo log."""
        for service in services:
            self.old_logs[service] = self.logs(service)

    def remove(self):
        for project in self.projects:
            require(project.startswith(PREFIX), 'progetto non di prova')
            stack.Stack(self.folder, project, self.commit).compose('down', '--volumes', '--remove-orphans', '--timeout', '5')


class Session:
    """Una persona nel browser: accesso dalla pagina di Keycloak con Authorization Code e PKCE, tutto attraverso Nginx."""
    def __init__(self, lab, wrong_verifier=False):
        self.lab, self.wrong_verifier = lab, wrong_verifier
        self.opener = urllib.request.build_opener(access.smoke.NoRedirect(), urllib.request.HTTPSHandler(context=lab.secure),
                                                  urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar(policy=access.smoke.LocalhostCookiePolicy())))

    def open(self, address, form=None):
        try:
            answer = self.opener.open(address, form and urllib.parse.urlencode(form).encode(), timeout=20)
        except urllib.error.HTTPError as error:
            answer = error
        with answer:
            require('Strict-Transport-Security' not in answer.headers, 'HSTS nella pagina di accesso')
            text = answer.read().decode(errors='replace')
            if answer.status >= 400:
                self.lab.refusals.append(f'{answer.headers}\n{text}')
            return answer.status, answer.headers.get('Location'), text

    def page(self):
        self.verifier = secrets.token_urlsafe(48)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(self.verifier.encode()).digest()).decode().rstrip('=')
        address = REALM + '/protocol/openid-connect/auth?' + urllib.parse.urlencode(dict(
            client_id='protoforge-frontend', response_type='code', scope='openid profile', redirect_uri=SITE + '/auth/callback',
            state='prova', code_challenge_method='S256', code_challenge=challenge))
        status, _, text = self.open(address)
        require(status == 200, f'pagina di accesso: HTTP {status}')
        return access.Page(address, status, text)

    def endpoint(self, name, **form):
        status, location, text = self.open(f'{REALM}/protocol/openid-connect/{name}', dict(form, client_id='protoforge-frontend'))
        answer = json.loads(text) if text.startswith('{') else {}
        self.lab.tokens |= {answer[kind] for kind in ('access_token', 'refresh_token', 'id_token') if kind in answer}
        return status, location, answer

    def sign_in(self, name, password):
        """Il token di accesso, oppure None se le credenziali sono rifiutate. Tutti i token restano in self.tokens."""
        form = self.page().forms['kc-form-login']
        require(form['action'].startswith(REALM + '/'), 'il modulo di accesso porta a un altro indirizzo')
        status, location, _ = self.open(form['action'], dict(form['fields'], username=name, password=password))
        if status == 200:
            return None
        require(status == 302 and location.startswith(SITE + '/auth/callback?'), f'ritorno inatteso dall\'accesso: HTTP {status}')
        code = urllib.parse.parse_qs(urllib.parse.urlparse(location).query)['code'][0]
        wrong, _, _ = self.endpoint('token', grant_type='authorization_code', redirect_uri=SITE + '/auth/callback', code=code,
                                    code_verifier=secrets.token_urlsafe(48)) if self.wrong_verifier else (400, None, None)
        require(wrong == 400, 'codice accettato senza il segreto PKCE della pagina')
        if self.wrong_verifier:
            return None
        status, _, self.tokens = self.endpoint('token', grant_type='authorization_code', redirect_uri=SITE + '/auth/callback', code=code, code_verifier=self.verifier)
        require(status == 200, f'scambio del codice: HTTP {status}')
        return self.tokens['access_token']

    def renew(self, tokens):
        """Gli stessi passi del frontend: il refresh token si usa una volta sola. Restituisce i nuovi token, o None se rifiutato."""
        status, _, answer = self.endpoint('token', grant_type='refresh_token', refresh_token=tokens['refresh_token'])
        require(status == 200 or (status, answer.get('error')) == (400, 'invalid_grant'), f'rinnovo: HTTP {status}')
        return answer if status == 200 else None


# -- fasi --------------------------------------------------------------------------------------------------------

def first_start(lab):
    # Un segreto casuale può iniziare con un trattino e sembrare un'opzione: qui succede sempre, non una volta su 64.
    for name in ('POSTGRES_ADMIN_PASSWORD', 'RABBITMQ_ADMIN_PASSWORD', 'KEYCLOAK_DB_PASSWORD', 'INVENTORY_CLIENT_SECRET'):
        checks.put(lab.folder / name, '-' + lab.secret())
    lab.run('segreti')
    checks.certificate(lab.authority, lab.folder)
    first = {name: value for name, value in lab.secrets().items() if name in (*stack.RANDOM, stack.SUBJECT)}
    require(len(first) == len(stack.RANDOM) + 1, 'segreti mancanti')
    checks.put(lab.folder / stack.ADMIN, lab.secret())
    lab.run('segreti')
    require({k: v for k, v in lab.secrets().items() if k in first} == first, 'un segreto è stato sostituito')
    text, seconds = lab.start('--commit', lab.commit)
    require(lab.healthy() and 'configurazione di master applicata' in text, 'stack non sano o console non configurata')
    ok('AC15-10', f'un comando accende tutto da zero e termina con {len(SERVICES)} container sani, in {seconds:.0f} secondi')
    ports = {(p['HostIp'], p['HostPort']) for d in lab.details().values() for mapped in d['NetworkSettings']['Ports'].values() for p in mapped or ()}
    require(ports == {('127.0.0.1', '443'), ('127.0.0.1', '9443')}, f'porte aperte: {sorted(ports)}')
    ok('AC15-13', 'sole porte aperte 443 e 9443, su 127.0.0.1')


def hardening(lab):
    for service, d in lab.details().items():
        host, limit = d['HostConfig'], d['HostConfig']['Memory']
        require(limit > 0 and host['MemorySwap'] == limit, f'{service}: limite di memoria assente o swap ammesso')
        require(host['ReadonlyRootfs'] and host['CapDrop'] == ['ALL'] and host['RestartPolicy']['Name'] == 'unless-stopped', f'{service}: impostazioni inattese')
        inside = docker('exec', lab.name(service), 'sh', '-c', 'cat /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory.swap.max; id -u; ls /run/secrets 2>/dev/null').split()
        require(inside[:2] == [str(limit), '0'] and inside[2] != '0', f'{service}: limite, swap o utente effettivi inattesi: {inside[:3]}')
        granted = {s.get('source') if isinstance(s, dict) else s for s in lab.configuration['services'][service].get('secrets', ())}
        require(set(inside[3:]) == granted, f'{service}: segreti visibili {sorted(inside[3:])}')
    ok('AC15-10', 'limiti effettivi senza swap, utente non root, file system in sola lettura, a ogni container soltanto i propri segreti')


def reaches(lab, service, host, port):
    attempt = f'nc -w 2 {host} {port} </dev/null' if service == 'nginx' else f'exec 3<>/dev/tcp/{host}/{port}'
    shell = ('sh',) if service == 'nginx' else ('timeout', '2', 'bash')
    return stack.command('docker', 'exec', lab.name(service), *shell, '-c', attempt).returncode == 0


def addresses(lab):
    """Gli indirizzi interni di Produzione, uno per rete."""
    found = lab.details()['production']['NetworkSettings']['Networks']
    return {name.removeprefix(lab.project + '_'): network['IPAddress'] for name, network in found.items()}


def grpc_listening(lab):
    """Su quali indirizzi Produzione ascolta sulla porta gRPC, letto dal kernel del container."""
    found = set()
    for row in docker('exec', lab.name('production'), 'sh', '-c', 'cat /proc/net/tcp /proc/net/tcp6 2>/dev/null; true').splitlines():
        fields = row.split()
        if len(fields) > 3 and fields[3] == '0A' and int(fields[1].split(':')[1], 16) == GRPC_PORT:
            raw = bytes.fromhex(fields[1].split(':')[0])
            # Gruppi di quattro byte, ciascuno scritto al contrario.
            address = ipaddress.ip_address(b''.join(raw[n:n + 4][::-1] for n in range(0, len(raw), 4)))
            found.add(str(getattr(address, 'ipv4_mapped', None) or address))
    return found


def grpc_problems(lab):
    """AC16-17: chi sta nella rete della specifica, dove Produzione ascolta e chi raggiunge quella porta, su ogni suo indirizzo."""
    network = json.loads(docker('network', 'inspect', f'{lab.project}_{GRPC_NETWORK}'))[0]
    members = sorted(container['Name'] for container in network['Containers'].values())
    expected, own = sorted(map(lab.name, ('quality', 'production'))), addresses(lab)
    found = [] if network['Internal'] else ['la rete della specifica ha un\'uscita']
    found += [] if members == expected else [f'nella rete della specifica ci sono {members}']
    if (listening := grpc_listening(lab)) != {own[GRPC_NETWORK]}:
        found.append(f'Produzione ascolta sulla {GRPC_PORT} su {sorted(listening)}, atteso {own[GRPC_NETWORK]}')
    attempts = [(service, name) for service in SERVICES if service != 'production' for name in own]
    with ThreadPoolExecutor(16) as pool:
        open_to = {pair for pair, yes in zip(attempts, pool.map(lambda pair: reaches(lab, pair[0], own[pair[1]], GRPC_PORT), attempts)) if yes}
    if open_to != {('quality', GRPC_NETWORK)}:
        found.append(f'raggiungono la {GRPC_PORT} di Produzione: {sorted(open_to)}')
    return found


def networks(lab):
    pairs = [(a, b) for a in SERVICES for b in SERVICES if a != b]
    with ThreadPoolExecutor(16) as pool:
        found = {pair for pair, yes in zip(pairs, pool.map(lambda pair: reaches(lab, *pair, PORT[pair[1]]), pairs)) if yes}
        expected = {pair for pair in pairs if frozenset(pair) in TALK}
        require(found == expected, f'collegamenti inattesi {sorted(found - expected)}, mancanti {sorted(expected - found)}')
        ok('AC15-10', f'reti separate: {len(pairs)} direzioni provate, {len(expected)} aperte e tutte necessarie')
        # Con l'indirizzo numerico: un nome non risolto non basterebbe a dire che l'uscita è chiusa.
        address = socket.getaddrinfo('github.com', 443, socket.AF_INET)[0][4][0]
        out = {service for service, yes in zip(SERVICES, pool.map(lambda s: reaches(lab, s, address, 443), SERVICES)) if yes}
    outcome = checks.internet(docker('info', '--format', '{{.OperatingSystem}}').strip(), out)
    require(reaches(lab, 'keycloak', 'github.com', 443), 'Keycloak non raggiunge github.com per nome')
    ok('AC15-10', outcome)
    require(not (found := grpc_problems(lab)), '; '.join(found))
    require('production' not in lab.configuration['services']['quality']['depends_on'], 'Qualità aspetta Produzione per partire')
    ok('AC16-17', f'rete della specifica interna, con soli Qualità e Produzione; la {GRPC_PORT} si apre solo lì e soltanto Qualità la raggiunge, '
       f'fra {len(SERVICES) - 1} container e {len(addresses(lab))} indirizzi di Produzione')
    # Controprova: un terzo container nella rete deve farsi notare, per la sua presenza e perché raggiunge la porta.
    network, intruder = f'{lab.project}_{GRPC_NETWORK}', lab.name('maintenance')
    docker('network', 'connect', network, intruder)
    try:
        found = grpc_problems(lab)
    finally:
        docker('network', 'disconnect', network, intruder)
    require(len(found) == 2 and all('maintenance' in problem for problem in found), f'terzo container nella rete della specifica non riconosciuto: {found}')
    require(not (found := grpc_problems(lab)), '; '.join(found))
    ok('AC16-17', 'controprova: con un terzo container nella rete la stessa verifica fallisce; tolto, riesce di nuovo')
    configuration = docker('exec', lab.name('nginx'), 'nginx', '-T')
    require('proxy_pass' in configuration and str(GRPC_PORT) not in configuration and 'grpc_pass' not in configuration, 'Nginx conosce la porta gRPC')
    for base, status in ((SITE, 405), ('https://localhost:9443', 404)):
        lab.expect(status, base + GRPC_METHOD, 'POST', {}, headers={'Content-Type': 'application/grpc', 'TE': 'trailers'})
    ok('AC16-17', f'Nginx non inoltra la {GRPC_PORT}: assente dalla sua configurazione, e il percorso gRPC è rifiutato su 443 e 9443')


def identity(lab):
    first = lab.administrator(stack.FIRST_ADMIN, stack.value_of(lab.folder / stack.ADMIN))
    found, expected = parity.live(first), parity.from_file()
    require(found == expected, f'realm diverso dal file: {[k for k in found.keys() | expected.keys() if found.get(k) != expected.get(k)]}')
    account = lab.sql('keycloak', "SELECT u.id FROM user_entity u JOIN realm r ON r.id = u.realm_id WHERE r.name = 'protoforge'")
    require(account == stack.value_of(lab.folder / stack.SUBJECT), 'identificativo del service account diverso da quello noto a Magazzino')
    page = Session(lab).page()
    require(not page.buttons and not any(name.startswith('social') for name in page.links), 'pulsanti di provider senza provider')
    accepted = [name for name in PEOPLE if Session(lab).sign_in(name, PUBLIC_PASSWORD)]
    require(not accepted, f'utenti di prova accettati: {accepted}')
    ok('AC15-24', f'realm uguale al file, nessuna persona, client Postman o provider, nessun pulsante, {len(PEOPLE)} utenti di prova rifiutati')
    issuers = [lab.expect(200, base + '/.well-known/openid-configuration')['issuer'] for base in (REALM, CONSOLE_REALMS + 'master')]
    require(issuers == [REALM, CONSOLE_REALMS + 'master'], 'emittenti inattesi')
    for path in ('/identity/admin/', '/identity/admin/master/console/', '/identity/realms/master/', '/identity/realms/master/.well-known/openid-configuration'):
        lab.expect(404, SITE + path)
    lab.expect(200, 'https://localhost:9443/identity/admin/master/console/')
    ok('AC15-25', 'console e realm master sulla sola porta 9443, realm protoforge gestito da lì dalla prima accensione')


def personal_administrator(lab):
    first_password = stack.value_of(lab.folder / stack.ADMIN)
    lab.known.add(first_password)
    first = lab.administrator(stack.FIRST_ADMIN, first_password, 'master')
    lab.admin = 'amministratore-di-prova', lab.secret()
    create_user(first, *lab.admin, ['admin'])
    mine = lab.administrator(*lab.admin, 'master')
    mine.call('DELETE', '/users/' + mine.call('GET', f'/users?exact=true&username={stack.FIRST_ADMIN}')[0]['id'])
    require(old_refused(lab, first_password), 'il primo amministratore entra ancora')
    (lab.folder / stack.ADMIN).unlink()
    lab.person = 'persona-di-prova', lab.secret()
    create_user(lab.administrator(*lab.admin), *lab.person, ['production', 'maintenance', 'quality'])
    ok('AC15-26', 'amministratore personale creato, iniziale eliminato e rifiutato, file della password tolto')


def old_refused(lab, password):
    try:
        lab.administrator(stack.FIRST_ADMIN, password, 'master').call('GET', '')
    except urllib.error.HTTPError as error:
        return error.code in (400, 401)
    return False


def create_user(realm, name, password, roles):
    realm.call('POST', '/users', dict(username=name, enabled=True, firstName='Prova', lastName='Prova', email=name + '@example.invalid', emailVerified=True,
                                      credentials=[dict(type='password', value=password, temporary=False)]))
    user = realm.call('GET', f'/users?exact=true&username={name}')[0]['id']
    realm.call('POST', f'/users/{user}/role-mappings/realm', [realm.call('GET', f'/roles/{role}') for role in roles])


def providers(lab):
    lab.known.add(fake := 'segreto-finto-' + secrets.token_hex(8))
    file = lab.folder / stack.PROVIDERS
    checks.put(file, f'GOOGLE_CLIENT_ID=cliente-finto\nGOOGLE_CLIENT_SECRET={fake}\nGITHUB_CLIENT_ID=\nGITHUB_CLIENT_SECRET=\n')
    def configure(*options):
        result = subprocess.run(**checks.python('tools/development/provision-identity-providers.py', '--production', '--config', file, '--admin', lab.admin[0],
                                                *options, KEYCLOAK_ADMIN_PASSWORD=lab.admin[1]), capture_output=True)
        lab.shown += result.stdout + result.stderr
        return result
    unknown = configure()
    require(unknown.returncode and 'non riconosciuto' in unknown.stderr and not Session(lab).page().buttons, 'autorità sconosciuta accettata')
    require(configure('--ca', str(lab.authority / 'ca.pem')).returncode == 0, 'configurazione dei provider non riuscita')
    require(set(Session(lab).page().buttons) == {'google'}, 'pulsante di Google assente')
    ok('AC15-25', 'provider configurato dalla console HTTPS con credenziali finte; con autorità sconosciuta lo script si ferma senza modifiche')


def stock(lab):
    return lab.sql('inventory', "SELECT string_agg(s::text, ';' ORDER BY s::text) FROM material_stock s")


def initial_stock(lab):
    lab.run('scorte')
    before = stock(lab)
    require(before.count(';') == 2 and 'già dei dati' in lab.run('scorte', refused=True)[0] and stock(lab) == before, 'secondo caricamento non rifiutato')
    ok('AC15-29', 'scorte caricate con il comando esplicito, secondo tentativo rifiutato senza cambiamenti')


def reservation(lab):
    token, before = lab.token(), stock(lab)
    lab.order = lab.expect(201, SITE + '/api/production/work-orders', 'POST', dict(
        code='PROVA-' + uuid.uuid4().hex[:12].upper(), quantity=5, specificationId='SPEC-DEMO-005', specificationRevision=2, quoteId='QUOTE-DEMO-005'), token)['id']
    status, answer = lab.request(f'{SITE}/api/production/work-orders/{lab.order}/material-reservations', 'POST', {}, token, {'Idempotency-Key': str(uuid.uuid4())})
    require(status in (200, 201) and lab.sql('inventory', "SELECT count(*) FROM reservation_requests WHERE status = 'RESERVED'") == '1' and stock(lab) != before,
            f'riserva non riuscita: HTTP {status}')
    ok('AC15-27', 'Produzione riserva materiali da Magazzino senza passaggi manuali su segreti o identificativi')


def claims(token):
    part = token.split('.')[1]
    return json.loads(base64.urlsafe_b64decode(part + '=' * (-len(part) % 4)))


def session(lab):
    """AC15-22, con i soli percorsi aperti dall'ingresso. I cinque minuti non si attendono: le durate si leggono nei token."""
    require(Session(lab, wrong_verifier=True).sign_in(*lab.person) is None, 'PKCE non applicato')
    person = Session(lab)
    person.sign_in(*lab.person)
    first = person.tokens
    access_claims, refresh_claims = claims(first['access_token']), claims(first['refresh_token'])
    checks.lifetime('token di accesso', 300, access_claims['exp'] - access_claims['iat'], first['expires_in'])
    checks.lifetime('refresh token', 1800, refresh_claims['exp'] - refresh_claims['iat'], first['refresh_expires_in'])
    longest = parity.from_file()['realm.ssoSessionMaxLifespan']
    require(longest == 28800 and 'offline_access' not in first['scope'], 'durata massima della sessione inattesa')
    lab.expect(200, SITE + '/api/production/machine-stoppages', token=first['access_token'])
    ok('AC15-22', 'accesso con PKCE; token di 5 minuti e rinnovo entro 30, letti dai token; sessione di 8 ore, letta dal realm acceso')
    second = person.renew(first)
    require(second and second['refresh_token'] != first['refresh_token'], 'rinnovo non riuscito')
    lab.expect(200, SITE + '/api/production/machine-stoppages', token=second['access_token'])
    require(person.renew(first) is None, 'refresh token già usato ancora accettato')
    ok('AC15-22', 'rinnovo riuscito, refresh token già usato rifiutato')
    # Le stesse due richieste del frontend quando si preme «Esci»: revoca, poi chiusura della sessione.
    leaving = Session(lab)
    leaving.sign_in(*lab.person)
    status, _, _ = leaving.endpoint('revoke', token=leaving.tokens['refresh_token'], token_type_hint='refresh_token')
    require(status == 200 and leaving.renew(leaving.tokens) is None, 'refresh token revocato ancora accettato')
    leaving = Session(lab)
    leaving.sign_in(*lab.person)
    status, location, _ = leaving.open(REALM + '/protocol/openid-connect/logout?' + urllib.parse.urlencode(dict(
        id_token_hint=leaving.tokens['id_token'], post_logout_redirect_uri=SITE + '/')))
    require(status == 302 and location.split('?')[0] == SITE + '/' and leaving.renew(leaving.tokens) is None, f'uscita non riuscita: HTTP {status}')
    require('kc-form-login' in leaving.page().forms, 'dopo l\'uscita non viene chiesto di accedere')
    ok('AC15-22', 'revoca e uscita: il refresh token non vale più e l\'accesso richiede di nuovo le credenziali')


def rework_cycle(lab):
    """US02, tutta attraverso Nginx: la commessa già riservata si lavora, si verifica, si rilavora e diventa chiudibile."""
    token = lab.token()
    made, checked = f'{SITE}/api/production/work-orders/{lab.order}', f'{SITE}/api/quality/work-orders/{lab.order}'
    lab.expect(404, checked + '/lot', token=token)
    lab.expect(200, made + '/work-plan/operations/1/assignment', 'PUT', dict(machineId='MC-CNC-01', operatorId='OP-04'), token)
    lab.expect(200, made + '/work-plan/operations/1/completion', 'POST', {}, token)
    until('evento ricevuto da Qualità', lambda: lab.request(checked + '/lot', token=token)[0] == 200, 30)
    lot = lab.expect(200, checked + '/lot', token=token)
    # L'elenco contiene solo i pezzi già verificati: gli altri si ricavano dal primo e dall'ultimo.
    pieces = [f'{lot["firstPieceId"][:-1]}{number}' for number in range(1, 6)]
    require(lot['counts']['awaitingInspection'] == 5 and pieces[-1] == lot['lastPieceId'], 'lotto diverso da quello atteso')
    ok('AC15-15', 'commessa, riserva, assegnazione e completamento; l\'evento apre il lotto in Qualità')
    for piece in pieces[:-1]:
        lab.expect(201, f'{checked}/pieces/{piece}/inspections/1', 'PUT', dict(outcome='ACCEPTED'), token)
    wrong = pieces[-1]
    lab.expect(201, f'{checked}/pieces/{wrong}/inspections/1', 'PUT', dict(outcome='REJECTED', defectCode='DRILLING_MISALIGNED', notes='Prova dello stack'), token)
    def seen(**expected):
        quality = lab.expect(200, made + '/quality', token=token)
        return all(quality['counts'][name] == value for name, value in expected.items()) and quality
    require(not until('esiti ricevuti da Produzione', lambda: seen(accepted=4, rejected=1), 30)['closable'], 'commessa chiudibile con un pezzo scartato')
    lab.expect(201, f'{made}/pieces/{wrong}/reworks/1', 'PUT', {}, token)
    lab.expect(200, f'{made}/pieces/{wrong}/reworks/1/completion', 'POST', {}, token)
    until('rilavorazione ricevuta da Qualità', lambda: lab.expect(200, f'{checked}/pieces/{wrong}', token=token)['status'] == 'AWAITING_REINSPECTION', 30)
    lab.expect(201, f'{checked}/pieces/{wrong}/inspections/2', 'PUT', dict(outcome='ACCEPTED'), token)
    done = until('seconda verifica ricevuta da Produzione', lambda: seen(accepted=5, rejected=0), 30)
    require(done['closable'] and len(done['pieces']) == 5, 'commessa non chiudibile o identità dei pezzi cambiata')
    ok('AC15-15', 'verifica con uno scarto, rilavorazione dello stesso pezzo, seconda verifica: commessa chiudibile con cinque pezzi')


def stopped_machine(lab):
    """US03, tutta attraverso Nginx: una macchina assegnata si ferma, si sceglie l'alternativa, poi la si ripristina."""
    token = lab.token()
    lab.second = order = lab.expect(201, SITE + '/api/production/work-orders', 'POST', dict(
        code='PROVA-' + uuid.uuid4().hex[:12].upper(), quantity=20, specificationId='SPEC-DEMO-026', specificationRevision=1, quoteId='QUOTE-DEMO-026'), token)['id']
    made = f'{SITE}/api/production/work-orders/{order}'
    status, _ = lab.request(made + '/material-reservations', 'POST', {}, token, {'Idempotency-Key': str(uuid.uuid4())})
    require(status in (200, 201), f'riserva: HTTP {status}')
    operation = made + '/work-plan/operations/1'
    lab.expect(200, operation + '/assignment', 'PUT', dict(machineId='MC-SAW-02', operatorId='OP-02'), token)
    stop = SITE + '/api/maintenance/machines/MC-SAW-02/stoppages/1'
    lab.expect(201, stop, 'PUT', dict(reason='BREAKDOWN', description='Prova dello stack'), token)
    def stoppages():
        return lab.expect(200, SITE + '/api/production/machine-stoppages', token=token)['machineStoppages']
    affected = until('fermo ricevuto da Produzione', stoppages, 30)[0]['affectedOperation']
    require(affected['workOrderId'] == order, 'il fermo non indica la lavorazione colpita')
    code = lab.expect(409, operation + '/completion', 'POST', {}, token)['code']
    alternatives = [machine['machineId'] for machine in affected['alternativeMachines']]
    ok('AC15-16', f'fermo registrato: la lavorazione assegnata è bloccata ({code}) e Produzione propone {len(alternatives)} alternative')
    require('MC-CNC-01' in alternatives, 'alternativa compatibile assente')
    lab.expect(200, operation + '/assignment', 'PUT', dict(machineId='MC-CNC-01', operatorId='OP-02'), token)
    require(stoppages()[0]['affectedOperation'] is None, 'lavorazione ancora colpita dopo la ripianificazione')
    lab.expect(201, stop + '/restoration', 'PUT', dict(workPerformed='Prova dello stack'), token)
    until('ripristino ricevuto da Produzione', lambda: not stoppages(), 30)
    found = lab.expect(200, made + '/work-plan', token=token)['operations'][0]
    require(found['status'] == 'ASSIGNED' and found['assignments'][-1]['machineId'] == 'MC-CNC-01', 'il ripristino ha cambiato la pianificazione')
    lab.expect(200, operation + '/completion', 'POST', {}, token)
    ok('AC15-16', 'ripianificata sull\'alternativa, macchina ripristinata senza effetti automatici, lavorazione completata')


# -- specifica della commessa, gRPC ---------------------------------------------------------------------------------

def specification_of(order):
    return f'{SITE}/api/quality/work-orders/{order}/specification'


def grpc_call(lab, method, token=None, order=''):
    """Una chiamata gRPC dal container di Qualità, l'unico che raggiunge Produzione: stato gRPC e messaggio ricevuto.

    L'immagine non contiene un client: i byte di HTTP/2 si compongono qui e passano da bash. Il token va nell'ingresso del
    comando, mai fra gli argomenti."""
    def frame(kind, flags, stream, content):
        return len(content).to_bytes(3, 'big') + bytes((kind, flags)) + stream.to_bytes(4, 'big') + content
    def text(value):
        value = value.encode()
        if len(value) < 127:
            return bytes((len(value),)) + value
        rest, size = len(value) - 127, b'\x7f'
        while rest >= 128:
            rest, size = rest // 128, size + bytes((rest % 128 + 128,))
        return size + bytes((rest,)) + value
    headers = {':method': 'POST', ':scheme': 'http', ':path': method, ':authority': f'{GRPC_NAME}:{GRPC_PORT}', 'te': 'trailers', 'content-type': 'application/grpc',
               **({'authorization': f'Bearer {token}'} if token else {})}
    message = b'\x0a' + text(order) if order else b''
    request = (b'PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n' + frame(4, 0, 0, b'') + frame(1, 4, 1, b''.join(b'\0' + text(name) + text(value) for name, value in headers.items()))
               + frame(0, 1, 1, b'\0' + len(message).to_bytes(4, 'big') + message))
    received = {0: b'', 1: b''}
    with subprocess.Popen(['docker', 'exec', '-i', lab.name('quality'), 'timeout', '20', 'bash', '-c',
                           f'exec 3<>/dev/tcp/{GRPC_NAME}/{GRPC_PORT} && {{ cat <&3 & cat >&3; kill $!; }}'],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as process:
        process.stdin.write(request)
        process.stdin.flush()
        ended = False
        while not ended:
            head = process.stdout.read(9)
            require(len(head) == 9, f'{method}: collegamento chiuso senza risposta')
            content, stream = process.stdout.read(int.from_bytes(head[:3], 'big')), int.from_bytes(head[5:], 'big')
            require(head[3] not in (3, 7), f'{method}: chiamata interrotta da Produzione')
            if stream == 1 and head[3] in received:
                received[head[3]] += content
                ended = head[4] & 1
        process.stdin.close()
    # Produzione scrive queste intestazioni per esteso: nome, lunghezza e valore.
    _, found, rest = received[1].partition(b'grpc-status')
    require(found and 0 < rest[0] < 3, f'{method}: risposta senza uno stato leggibile')
    return int(rest[1:1 + rest[0]]), received[0]


def stored(lab, order):
    """La specifica salvata nella commessa, letta dal database di Produzione."""
    return json.loads(lab.sql('production', "SELECT json_build_object('workOrderId', id, 'specificationId', specification_id, 'specificationRevision', "
                              f"specification_revision, 'title', title, 'materialCode', material_code, 'tolerances', tolerances) FROM work_orders WHERE id = '{order}'"))


def second_lot(lab):
    """Completa la commessa della macchina ferma, che ha anche una foratura: Qualità apre un lotto con pezzi ancora da verificare."""
    token, operation = lab.token(), f'{SITE}/api/production/work-orders/{lab.second}/work-plan/operations/2'
    lab.expect(200, operation + '/assignment', 'PUT', dict(machineId='MC-DRL-01', operatorId='OP-03'), token)
    lab.expect(200, operation + '/completion', 'POST', {}, token)
    until('secondo lotto aperto', lambda: lab.request(f'{SITE}/api/quality/work-orders/{lab.second}/lot', token=token)[0] == 200, 30)


def specification(lab):
    """AC16-18 e AC16-04, con una persona che ha il solo ruolo quality."""
    inspector = 'qualita-di-prova', lab.secret()
    create_user(lab.administrator(*lab.admin), *inspector, ['quality'])
    token = Session(lab).sign_in(*inspector)
    second_lot(lab)
    for order in (lab.order, lab.second):
        require(lab.expect(200, specification_of(order), token=token) == stored(lab, order), 'specifica diversa da quella salvata nella commessa')
    for service, d in lab.details().items():
        if service in ('quality', 'production'):
            written = [line for line in docker('diff', d['Id']).splitlines() if not line.split()[1].startswith(('/run', '/tmp'))]
            require(d['HostConfig']['ReadonlyRootfs'] and not written, f'{service}: file system scrivibile o modificato: {written[:3]}')
    ok('AC16-18', 'con il ruolo quality la specifica di due commesse arriva attraverso Nginx, uguale al database di Produzione; '
       'server e client gRPC lavorano con il file system in sola lettura')
    values = dict(orderId=lab.order, requestId=str(uuid.uuid4()), pieceId='PROVA-P001', sequence='1', inspectionNumber='1')
    routes = [(method.upper(), path) for file in sorted((ROOT / 'contracts').glob('*/*.openapi.json')) for path, operations in json.loads(file.read_text(encoding='utf-8'))['paths'].items()
              if path.startswith('/api/production/') for method in operations if method in ('get', 'post', 'put')]
    require(len(routes) > 10, 'rotte di Produzione non trovate nei contratti')
    for method, path in routes:
        lab.expect(403, SITE + path.format(**values), method, None if method == 'GET' else {}, token, {'Idempotency-Key': str(uuid.uuid4())})
    ok('AC16-04', f'le {len(routes)} rotte REST di Produzione restano vietate al ruolo quality: 403')
    unknown = (GRPC_SERVICE + 'ListWorkOrderSpecifications', '/grpc.reflection.v1.ServerReflection/ServerReflectionInfo',
               '/grpc.reflection.v1alpha.ServerReflection/ServerReflectionInfo', '/grpc.health.v1.Health/Check')
    calls = [(GRPC_METHOD, token), (GRPC_METHOD, None), *((method, who) for method in unknown for who in (token, None))]
    with ThreadPoolExecutor(len(calls)) as pool:
        (right, message), (anonymous, nothing), *others = pool.map(lambda call: grpc_call(lab, *call, lab.order), calls)
    # La prima chiamata dimostra che questo client funziona, quindi che i rifiuti sono veri.
    require(right == 0 and stored(lab, lab.order)['tolerances'].encode() in message, f'lettura diretta non riuscita: stato {right}')
    require(anonymous == 16 and not nothing, f'chiamata senza token: stato {anonymous}, atteso 16')
    require({status for status, _ in others} == {12}, f'metodi non offerti: stati {[status for status, _ in others]}, atteso 12')
    ok('AC16-04', 'gRPC: senza token UNAUTHENTICATED; metodo sconosciuto, reflection e stato di salute UNIMPLEMENTED, con e senza token')


def answers_health(lab, service):
    """La risposta vera del servizio. Lo stato mostrato da Docker cambia soltanto dopo molti controlli falliti."""
    return stack.command('docker', 'exec', lab.name(service), *lab.configuration['services'][service]['healthcheck']['test'][1:]).returncode == 0


def process_of(lab, service):
    d = lab.details()[service]
    return d['Id'], d['State']['Pid'], d['State']['StartedAt'], d['RestartCount']


def unavailable(lab, token):
    return lab.expect(503, specification_of(lab.second), token=token)['code'] == 'SPECIFICATION_UNAVAILABLE'


def recovered(lab, quality):
    """Si preme «Riprova» di continuo mentre Produzione riparte. Secondi fra la sua prima risposta sana e la prima lettura riuscita."""
    token, deadline, healthy, failures = lab.token(), time.monotonic() + 120, None, 0
    while True:
        if healthy is None and answers_health(lab, 'production'):
            healthy = time.monotonic()
        status, body = lab.request(specification_of(lab.second), token=token)
        now = time.monotonic()
        if status == 200:
            break
        require((status, body['code']) == (503, 'SPECIFICATION_UNAVAILABLE'), f'durante la ripartenza: HTTP {status}')
        failures += 1
        require(now < deadline and (healthy is None or now - healthy <= RECOVERY), f'specifica non tornata entro {RECOVERY} secondi da Produzione sana')
        time.sleep(0.3)
    seconds = now - healthy if healthy else 0
    require(seconds <= RECOVERY and body == stored(lab, lab.second), f'specifica tornata dopo {seconds:.1f} secondi, o diversa')
    require(process_of(lab, 'quality') == quality, 'Qualità è ripartita')
    until('stack di nuovo sano', lab.healthy, 120)
    require(not (found := grpc_problems(lab)), '; '.join(found))
    return f'dopo {failures} tentativi falliti la lettura riesce {seconds:.1f} secondi dopo che Produzione è sana (massimo {RECOVERY}), con lo stesso processo di Qualità'


def production_killed(lab):
    """AC16-11: Produzione si interrompe di colpo, senza poter chiudere i collegamenti."""
    checked, token, quality = f'{SITE}/api/quality/work-orders/{lab.second}', lab.token(), process_of(lab, 'quality')
    piece = lab.expect(200, checked + '/lot', token=token)['firstPieceId']
    docker('kill', lab.name('production'))
    require(all(unavailable(lab, token) for _ in range(3)), 'codice inatteso con Produzione spenta')
    lab.expect(201, f'{checked}/pieces/{piece}/inspections/1', 'PUT', dict(outcome='REJECTED', defectCode='DIMENSION_OUT_OF_TOLERANCE', notes='Prova dello stack'), token)
    lab.expect(502, f'{SITE}/api/production/work-orders/{lab.second}', token=token)
    require(answers_health(lab, 'quality'), 'Qualità non è sana con Produzione spenta')
    ok('AC16-11', 'Produzione interrotta di colpo: 503 SPECIFICATION_UNAVAILABLE, Qualità sana e verifica registrata')
    docker('start', lab.name('production'))
    ok('AC16-11', 'Produzione riaccesa: ' + recovered(lab, quality))


def production_moved(lab):
    """AC16-11: un container nuovo con un altro indirizzo. Un segnaposto occupa il precedente finché Docker non ne ha scelto un altro."""
    before, details, quality = addresses(lab)[GRPC_NETWORK], lab.details(), process_of(lab, 'quality')
    holder = lab.project + '-segnaposto'
    lab.keep_logs('production')
    docker('rm', '-f', lab.name('production'))
    try:
        docker('run', '-d', '--name', holder, '--network', f'{lab.project}_{GRPC_NETWORK}', '--ip', before, '--entrypoint', 'sleep',
               details['nginx']['Config']['Image'], '300')
        require(unavailable(lab, lab.token()), 'codice inatteso senza il container di Produzione')
        created = stack.Stack(lab.folder, lab.project).compose('up', '-d', '--no-deps', 'production')
        require(created.returncode == 0, 'container di Produzione non ricreato')
    finally:
        stack.command('docker', 'rm', '-f', holder)
    now = addresses(lab)[GRPC_NETWORK]
    require(now != before and lab.details()['production']['Id'] != details['production']['Id'], f'indirizzo interno invariato: {now}')
    ok('AC16-11', f'container di Produzione ricreato, indirizzo interno da {before} a {now}: ' + recovered(lab, quality))


def machine(lab, event, name='MC-SAW-01'):
    """Un comando di Manutenzione mentre Produzione è spenta: l'evento resta in attesa nel broker."""
    token = lab.token()
    docker('stop', lab.name('production'))
    path = f'{SITE}/api/maintenance/machines/{name}/stoppages/1'
    if event == 'fermo':
        status, _ = lab.request(path, 'PUT', dict(reason='BREAKDOWN', description='Prova dello stack'), token)
    else:
        status, _ = lab.request(path + '/restoration', 'PUT', dict(workPerformed='Prova dello stack'), token)
    require(status in (200, 201), f'{event} non registrato: HTTP {status}')
    until('evento in attesa nel broker', lambda: lab.waiting('production.maintenance-events') == 1, 30)


def stopped_machines(lab):
    return [m['machineId'] for m in lab.expect(200, SITE + '/api/production/machine-stoppages', token=lab.token())['machineStoppages']]


def applied(lab, machines):
    """Produzione ha applicato gli eventi di Manutenzione: le macchine ferme che mostra sono queste. Falso se non risponde ancora."""
    status, body = lab.request(SITE + '/api/production/machine-stoppages', token=lab.token())
    return status == 200 and [m['machineId'] for m in body['machineStoppages']] == machines


def survived(lab, how, machines):
    """Dopo ogni ripartenza: stessi dati, stesse persone, console configurata e primo amministratore assente."""
    require(lab.healthy(), 'stack non sano')
    until('messaggio consegnato', lambda: stopped_machines(lab) == machines and lab.waiting('production.maintenance-events') == 0, 30)
    lab.expect(200, f'{SITE}/api/production/work-orders/{lab.order}', token=lab.token())
    require(stock(lab) == lab.stock and set(Session(lab).page().buttons) == {'google'}, 'scorte o provider cambiati')
    require(not (found := grpc_problems(lab)), '; '.join(found))
    ok('AC15-30', f'{how}: commessa, scorte, riserva, persona, ruoli e provider conservati, messaggio in attesa consegnato')
    users = [u['username'] for u in lab.administrator(*lab.admin, 'master').call('GET', '/users')]
    require(users == [lab.admin[0]] and stack.FIRST_ADMIN not in users, f'amministratori presenti: {len(users)}')
    lab.expect(200, CONSOLE_REALMS + 'master/.well-known/openid-configuration')
    ok('AC15-26', f'{how}, senza la password iniziale: console configurata, HSTS assente, primo amministratore non ricomparso')


def restart(lab):
    lab.stock = stock(lab)
    machine(lab, 'fermo')
    lab.run('ferma')
    require(not any(d['State']['Running'] for d in lab.details().values()), 'container ancora accesi dopo ferma')
    text, _ = lab.start()
    require('già presente' in text, 'configurazione di master riscritta senza bisogno')
    survived(lab, 'arresto e riavvio', ['MC-SAW-01'])


def recreate(lab):
    before = {service: d['Id'] for service, d in lab.details().items()}
    machine(lab, 'ripristino')
    lab.keep_logs(*SERVICES)
    require(stack.Stack(lab.folder, lab.project).compose('down').returncode == 0, 'eliminazione dei container non riuscita')
    lab.start()
    require(all(d['Id'] != before[service] for service, d in lab.details().items()), 'container non ricreati')
    survived(lab, 'ricreazione dei container', [])


def interrupted_configuration(lab):
    """La console si riconosce dal suo stato: se manca qualcosa e nessuno può applicarlo, l'avvio lo dice."""
    master = lab.administrator(*lab.admin, 'master')
    now = master.call('GET', '')
    master.call('PUT', '', dict(now, browserSecurityHeaders=dict(now['browserSecurityHeaders'], strictTransportSecurity='max-age=31536000')))
    text, _ = lab.start(refused=True)
    require('HSTS da togliere' in text and 'primo amministratore' in text, 'spiegazione assente')
    password = lab.secret()
    create_user(master, stack.FIRST_ADMIN, password, ['admin'])
    checks.put(lab.folder / stack.ADMIN, password)
    require('configurazione di master applicata' in lab.start()[0], 'configurazione non completata')
    master.call('DELETE', '/users/' + master.call('GET', f'/users?exact=true&username={stack.FIRST_ADMIN}')[0]['id'])
    (lab.folder / stack.ADMIN).unlink()
    ok('AC15-25', 'configurazione di master incompleta: avvio fallito con spiegazione, poi completato ripetendo il comando')


def crash(lab):
    """Ogni programma termina da sé, senza che Docker riceva un comando di arresto."""
    for service in SERVICES:
        # PostgreSQL, con TERM, aspetterebbe la chiusura di tutte le connessioni.
        stack.command('docker', 'exec', lab.name(service), 'sh', '-c', f'kill -{"INT" if service == "postgres" else "TERM"} 1')
    until('riavvio di ogni container', lambda: all(d['RestartCount'] for d in lab.details().values()), 60)
    until('stack di nuovo sano', lab.healthy, 120)
    until('applicazione di nuovo raggiungibile', lambda: lab.request(f'{SITE}/api/production/work-orders/{lab.order}', token=lab.token())[0] == 200, 30)
    ok('AC15-31', f'{len(SERVICES)} container interrotti insieme, ripartiti e sani senza interventi')
    require(not (found := grpc_problems(lab)), '; '.join(found))
    until('specifica di nuovo letta', lambda: lab.request(specification_of(lab.order), token=lab.token())[0] == 200, RECOVERY)
    ok('AC16-17', f'dopo arresto, ricreazione e interruzione di tutto lo stack la {GRPC_PORT} resta aperta solo nella rete della specifica')


def unable_to_start(lab):
    """Un servizio che non può partire: il messaggio dice quale e perché, senza mostrare il segreto."""
    file = lab.folder / 'QUALITY_DB_PASSWORD'
    right = stack.value_of(file)
    lab.known.add(right)
    checks.put(file, lab.secret())
    lab.keep_logs('quality')
    docker('rm', '-f', lab.name('quality'))
    services = stack.Stack(lab.folder, lab.project)
    try:
        with redirect_stdout(io.StringIO()):
            services.up('Prova', 'quality')
        raise Failed('un servizio senza accesso al database risulta sano')
    except stack.Refused as error:
        message = str(error)
        lab.shown += message
    require('- quality ' in message and 'docker logs' in message and '- production ' not in message, f'messaggio non chiaro:\n{lab.clean(message)}')
    checks.put(file, right)
    lab.keep_logs('quality')
    docker('rm', '-f', lab.name('quality'))
    lab.start()
    ok('AC15-10', 'servizio che non parte: il messaggio nomina soltanto lui e mostra il suo log; corretto il valore, lo stesso comando completa')


# -- backup e ripristino -------------------------------------------------------------------------------------------

def picture(lab):
    """Ciò che le persone vedono: commessa ed esiti, scorte, riserve, fermi, persone con i ruoli, provider."""
    token, admin = lab.token(), lab.administrator(*lab.admin)
    made = f'{SITE}/api/production/work-orders/{lab.order}'
    def read():
        status, body = lab.request(specification_of(lab.order), token=token)
        return status == 200 and body
    people = {user['username']: sorted(role['name'] for role in admin.call('GET', f'/users/{user["id"]}/role-mappings/realm'))
              for user in admin.call('GET', '/users')}
    return dict(order=lab.expect(200, made, token=token), plan=lab.expect(200, made + '/work-plan', token=token), quality=lab.expect(200, made + '/quality', token=token),
                lot=lab.expect(200, f'{SITE}/api/quality/work-orders/{lab.order}/lot', token=token), machines=lab.expect(200, SITE + '/api/maintenance/machines', token=token),
                specification=until('specifica letta', read, RECOVERY), stock=stock(lab), reservations=lab.sql('inventory', "SELECT string_agg(r::text, ';' ORDER BY r::text) FROM reservation_requests r"),
                people=people, providers=[p['alias'] for p in admin.call('GET', '/identity-provider/instances')], buttons=sorted(Session(lab).page().buttons),
                administrators=[u['username'] for u in lab.administrator(*lab.admin, 'master').call('GET', '/users')])


def copies(lab):
    return sorted(path.name for path in lab.copies.iterdir()) if lab.copies.exists() else []


def running_since(lab):
    return {service: (d['Id'], d['State']['StartedAt']) for service, d in lab.details().items()}


def backup_refused(lab):
    """Un evento non consegnato andrebbe perso: finché c'è, nessuna copia e nessun container toccato."""
    def refused(*words):
        before = running_since(lab)
        text, _ = lab.run('backup', '--destinazione', str(lab.copies), refused=True)
        require(all(word in text for word in words) and 'nulla è stato modificato' in text, f'messaggio inatteso:\n{lab.clean(text)}')
        require(running_since(lab) == before and not copies(lab), 'container toccati o copia creata')
    broker, publisher = lab.name('rabbitmq'), dict(os.environ, BROKER=stack.value_of(lab.folder / 'RABBITMQ_ADMIN_PASSWORD'))
    machine(lab, 'fermo', 'MC-DRL-01')
    refused('coda production.maintenance-events: 1 messaggi in attesa', 'production non è acceso')
    docker('start', lab.name('production'))
    until('fermo applicato da Produzione', lambda: lab.healthy() and applied(lab, ['MC-DRL-01']), 60)
    until('messaggio consegnato', lambda: lab.waiting('production.maintenance-events') == 0, 30)
    sent = stack.command('docker', 'exec', '-e', 'BROKER', broker, 'sh', '-c', 'rabbitmqadmin --username broker-admin-local --password="$BROKER" publish message '
                         '--routing-key production.maintenance-events.dlq --payload prova', env=publisher)
    require(sent.returncode == 0, f'messaggio di prova non inviato: {lab.clean(sent.stdout + sent.stderr)[-500:]}')
    until('messaggio nella DLQ', lambda: lab.waiting('production.maintenance-events.dlq') == 1, 20)
    refused('coda production.maintenance-events.dlq: 1 messaggi, scartati')
    docker('exec', broker, 'rabbitmqctl', '-q', 'purge_queue', 'production.maintenance-events.dlq')
    docker('stop', broker)
    status, _ = lab.request(f'{SITE}/api/maintenance/machines/MC-DRL-01/stoppages/1/restoration', 'PUT', dict(workPerformed='Prova dello stack'), lab.token())
    require(status == 201, f'ripristino della macchina: HTTP {status}')
    unpublished = stack.Stack(lab.folder, lab.project).pending()
    require('maintenance: 1 eventi da pubblicare' in unpublished and any('non si possono leggere' in line for line in unpublished), f'evento non riconosciuto: {unpublished}')
    refused('rabbitmq non è acceso e sano')
    docker('start', broker)
    # Prima l'effetto, poi i conteggi: appena pubblicato, l'evento può essere in coda mentre il conteggio dice ancora zero.
    until('ripristino applicato da Produzione', lambda: lab.healthy() and applied(lab, []), 90)
    until('nessun evento in sospeso', lambda: not stack.Stack(lab.folder, lab.project).pending(), 30)
    ok('AC15-32', 'backup rifiutato con eventi da pubblicare, coda non vuota, messaggio in una DLQ o broker spento: li nomina e non tocca nulla')


def backup_interrupted(lab):
    text = lab.interrupted('Copia di quality', signal.SIGTERM, 'backup', '--destinazione', str(lab.copies))
    require('nessuna copia creata' in text and lab.healthy() and not copies(lab), 'stack non riacceso o copia incompleta rimasta')
    ok('AC15-32', 'backup interrotto a metà: stack di nuovo acceso e sano, nessuna copia incompleta')
    # Un evento compare dopo il primo controllo: si simula la sola lettura, il resto è vero.
    answers, real, wait = iter([[]]), stack.Stack.pending, stack.ARRIVAL
    stack.Stack.pending, stack.ARRIVAL = lambda _: next(answers, ['coda di prova: 1 messaggi in attesa']), 1
    try:
        with redirect_stdout(io.StringIO()):
            stack.back_up(lab.folder, lab.project, lab.copies)
        raise Failed('copia creata con un evento in attesa')
    except stack.Refused as error:
        require('coda di prova' in str(error) and lab.healthy() and not copies(lab), 'stack non riacceso dopo il secondo controllo')
    finally:
        stack.Stack.pending, stack.ARRIVAL = real, wait
        signal.signal(signal.SIGTERM, signal.SIG_DFL)
    ok('AC15-32', 'evento arrivato durante l\'arresto: il secondo controllo rifiuta la copia e lo stack torna acceso')


def backup(lab):
    lab.picture = picture(lab)
    before = {service: d['Id'] for service, d in lab.details().items()}
    text, seconds = lab.run('backup', '--destinazione', str(lab.copies))
    require('email, segreti dei provider' in text and lab.healthy(), 'avviso assente o stack non riacceso')
    require({service: d['Id'] for service, d in lab.details().items()} == before, 'container ricreati dal backup')
    require(len(copies(lab)) == 1, f'copie: {copies(lab)}')
    lab.copy = lab.copies / copies(lab)[0]
    modes = {path.stat().st_mode & 0o777 for path in lab.copy.iterdir()} | {lab.copy.stat().st_mode & 0o777, lab.copies.stat().st_mode & 0o777}
    require(modes == {0o600, 0o700}, 'copia accessibile ad altri utenti')
    text = (lab.copy / stack.MANIFEST).read_text()
    lab.manifest = json.loads(text)
    require(lab.manifest['commit'] == lab.commit and len(lab.manifest['file']) == 5 and not [n for n, value in lab.secrets().items() if value in text],
            'riepilogo incompleto o con segreti')
    require(picture(lab) == lab.picture, 'dati cambiati dal backup')
    ok('AC15-32', f'backup in {seconds:.0f} secondi: cinque database, riepilogo senza segreti, file del solo proprietario, stack di nuovo com\'era')


def restore_refused(lab):
    new = lab.projects[1]
    def refused(copy, *words, options=(), project=new):
        text = subprocess.run(**lab.program('ripristina', '--copia', str(copy), *options, project=project), capture_output=True)
        shown = text.stdout + text.stderr
        lab.shown += shown
        require(text.returncode and all(word in shown for word in words), f'atteso {words}:\n{lab.clean(shown)}')
        require(not stack.exists(new), 'il ripristino rifiutato ha creato qualcosa')
    def spoiled(change):
        target = lab.copies / 'guasta'
        shutil.rmtree(target, ignore_errors=True)
        shutil.copytree(lab.copy, target)
        change(target)
        return target
    def flip(path):
        content = bytearray(path.read_bytes())
        content[len(content) // 2] ^= 1
        path.write_bytes(content)
    refused(spoiled(lambda c: flip(c / 'keycloak.dump')), 'non è integra', 'keycloak.dump è stato modificato')
    refused(spoiled(lambda c: checks.put(c / stack.MANIFEST, (c / stack.MANIFEST).read_text().replace('"stack": "', '"stack": "x'))), f'{stack.MANIFEST} è stato modificato')
    ok('AC15-32', 'copia alterata rifiutata, nei dati e nel riepilogo')
    refused(spoiled(lambda c: (c / 'quality.dump').unlink()), 'quality.dump manca')
    refused(spoiled(lambda c: (c / stack.MANIFEST).unlink()), 'non è una copia completa')
    half = lab.copies / ('mezza' + stack.PARTIAL)
    shutil.copytree(lab.copy, half)
    refused(half, 'interrotta a metà')
    ok('AC15-32', 'copia incompleta rifiutata: file mancante, riepilogo mancante, backup interrotto')
    other = lab.folder.with_name('altri-segreti')
    subprocess.run(**lab.program('segreti', '--segreti', str(other), project=new), capture_output=True)
    refused(lab.copy, 'INVENTORY_CLIENT_SECRET non è quello', f'{stack.SUBJECT} non è quello', options=('--segreti', str(other)))
    ok('AC15-32', 'segreti diversi riconosciuti prima di creare qualcosa')
    refused(lab.copy, f'già occupata dallo stack {lab.project}', 'ferma')
    refused(lab.copy, f'{lab.project} esiste già', project=lab.project)
    refused(lab.copy, 'togliere --commit', options=('--commit', '0' * 40))
    ok('AC15-32', 'originale acceso, progetto già esistente e commit diverso rifiutati')
    shutil.rmtree(half)
    shutil.rmtree(lab.copies / 'guasta')


def restore(lab):
    original, new = lab.projects
    lab.run('ferma')
    before = {service: d['Id'] for service, d in lab.details().items()}
    options = ('ripristina', '--copia', str(lab.copy), '--autorita', str(lab.authority / 'ca.pem'))
    lab.project = new
    # Senza preavviso, come se si spegnesse il PC.
    lab.interrupted('Ripristino di quality', signal.SIGKILL, *options)
    require('ripristino non completato' in lab.start(refused=True)[0], 'stack a metà avviato')
    text, seconds = lab.run(*options)
    require('si ricomincia' in text and lab.healthy(), 'ripristino non ripreso')
    ok('AC15-32', f'ripristino interrotto di colpo, poi completato con lo stesso comando in {seconds:.0f} secondi; lo stack a metà non si può avviare')
    require(picture(lab) == lab.picture, f'dati diversi: {[k for k, v in picture(lab).items() if v != lab.picture[k]]}')
    ok('AC15-32', 'nello stack ripristinato commessa, esiti, scorte, riserve, fermi, persone, ruoli, provider e amministratori sono uguali')
    lab.run('ferma')
    lab.keep_logs(*SERVICES)
    lab.project = original
    lab.run('avvia', '--autorita', str(lab.authority / 'ca.pem'))
    require({service: d['Id'] for service, d in lab.details().items()} == before and picture(lab) == lab.picture, 'originale cambiato')
    now = stack.Stack(lab.folder, original)
    changed = [d for d in stack.DATABASES[:4] if now.contents(d) != {k: v for k, v in lab.manifest['contenuto'][d].items()}]
    require(not changed, f'database dell\'originale cambiati: {changed}')
    ok('AC15-32', 'originale riacceso: stessi container e stessi dati, tabella per tabella')


def pieces(tokens):
    """Ogni tratto di 24 caratteri delle parti di un token: trova anche un token tagliato, se ne restano almeno 47."""
    return {part[n:n + 24] for token in tokens for part in token.split('.') for n in range(0, len(part) - 23, 24)}


def contains(wanted, text):
    return any(run[n:n + 24] in wanted for run in re.findall(r'[\w-]{24,}', text) for n in range(len(run) - 23))


def secrecy(lab):
    texts = {'uscite del programma': lab.shown, 'docker inspect': docker('inspect', *map(lab.name, SERVICES))}
    for service in SERVICES:
        texts[f'log di {service}'] = lab.logs(service)
        # Argomenti e, per confronto, nessuna variabile: l'ambiente di un processo è visibile solo al suo utente e a root.
        texts[f'argomenti in {service}'] = docker('exec', lab.name(service), 'sh', '-c', 'cat /proc/[0-9]*/cmdline 2>/dev/null | tr "\\0" " "; true')
    values = lab.secrets()
    # Non è un segreto ma un identificativo: compare negli indirizzi delle API di amministrazione, come quello di ogni utente.
    del values[stack.SUBJECT]
    values['chiave del certificato'] = (lab.folder / stack.KEY).read_text().splitlines()[5]
    found = [f'{name} in {where}' for name, value in values.items() for where, text in texts.items() if value in text]
    require(not found, f'segreti visibili: {found}')
    ok('AC15-36', f'{len(values)} segreti cercati in docker inspect, argomenti, log e uscite del programma: nessuno presente')
    wanted, example = pieces(lab.tokens), lab.token()
    for leak in (example, example.rsplit('.', 1)[0], example[70:125], example[-60:-5]):
        require(contains(pieces([example]), f'x {leak} y'), 'la ricerca non trova un token, intero o in parte')
    texts.update({f'risposta d\'errore {n}': text for n, text in enumerate(lab.refusals)})
    found = sorted({re.sub(r' \d+$', '', where) for where, text in texts.items() if contains(wanted, text)})
    require(len(lab.tokens) > 5 and lab.refusals and not contains(wanted, 'nessun token qui') and not found, f'token visibili: {found}')
    ok('AC16-13', f'{len(lab.tokens)} token cercati, interi o in parte, nei log degli {len(SERVICES)} container, anche di quelli eliminati, e in {len(lab.refusals)} risposte d\'errore: nessuno')


def memory(lab):
    """Lettura breve: a riposo, dopo un carico di letture, picchi e contatori del kernel."""
    def read(file):
        return {s: docker('exec', lab.name(s), 'cat', f'/sys/fs/cgroup/{file}').split() for s in SERVICES}
    before, token = read('memory.current'), lab.token()
    pages = [f'{SITE}/api/production/work-orders/{lab.order}', specification_of(lab.order), SITE + '/api/production/machine-stoppages', SITE + '/api/maintenance/machines',
                 SITE + '/', REALM + '/.well-known/openid-configuration']
    end, count = time.monotonic() + 10, 0
    with ThreadPoolExecutor(8) as pool:
        while time.monotonic() < end:
            answers = list(pool.map(lambda n: lab.request(pages[n % len(pages)], token=token)[0], range(80)))
            require(set(answers) == {200}, f'risposte sotto carico: {sorted(set(answers))}')
            count += len(answers)
    after, peak, events = read('memory.current'), read('memory.peak'), read('memory.events')
    print(f'Memoria in MiB, {count} letture in 10 secondi. Non definitiva: dipende dalle immagini e da ciò che lo stack ha già fatto.')
    total = [0, 0, 0]
    for service, d in lab.details().items():
        row = [int(values[service][0]) >> 20 for values in (before, after, peak)]
        total = [a + b for a, b in zip(total, row)]
        print(f'  {service:<12}riposo {row[0]:>4}  dopo il carico {row[1]:>4}  picco {row[2]:>4}  limite {d["HostConfig"]["Memory"] >> 20:>4}')
        kills = dict(zip(events[service][::2], events[service][1::2]))
        require(kills['oom'] == kills['oom_kill'] == '0' and not d['State']['OOMKilled'], f'{service}: memoria esaurita')
    print(f'  {"somma":<12}riposo {total[0]:>4}  dopo il carico {total[1]:>4}  picco {total[2]:>4}')
    ok('AC15-10', 'nessun container ha esaurito la memoria: contatori oom e oom_kill a zero')


# Ogni parte parte da zero e basta a sé stessa: la CI le esegue in due job paralleli.
PREPARATION = (first_start, identity, personal_administrator, providers, initial_stock, reservation)
PARTS = dict(
    operation=(*PREPARATION, hardening, networks, session, rework_cycle, stopped_machine, specification, memory, production_killed,
               production_moved, restart, recreate, interrupted_configuration, crash,
               unable_to_start, secrecy),
    copies=(*PREPARATION, rework_cycle, backup_refused, backup_interrupted, backup, restore_refused, restore, secrecy))
EVERY = tuple(dict.fromkeys(phase for part in (PARTS['operation'][:-1], PARTS['copies']) for phase in part))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--revision', help='commit delle immagini, se diverso da quello corrente')
    parser.add_argument('--part', choices=PARTS, help='una sola delle due parti; senza, tutte le fasi sullo stesso stack')
    parser.add_argument('--skip', choices=[phase.__name__ for phase in EVERY[len(PREPARATION):]], action='append', default=[], help='salta questa fase; si può ripetere')
    options = parser.parse_args()
    commit = options.revision or stack.command('git', '-C', str(ROOT), 'rev-parse', 'HEAD').stdout.strip()
    planned = PARTS[options.part] if options.part else EVERY
    phases = [phase for phase in planned if phase.__name__ not in options.skip]
    with tempfile.TemporaryDirectory(prefix='protoforge-stack-') as folder:
        lab = Lab(Path(folder), commit)
        lab.folder.mkdir()
        lab.configuration = json.loads(stack.Stack(lab.folder, lab.project, commit).compose('config', '--format', 'json').stdout)
        lab.token = lambda: Session(lab).sign_in(*lab.person)
        try:
            for phase in phases:
                started = time.monotonic()
                phase(lab)
                print(f'  ({phase.__name__}: {time.monotonic() - started:.0f} s)', flush=True)
        except (Failed, access.Failed, stack.Refused, urllib.error.URLError, http.client.HTTPException, OSError, KeyError, ValueError) as error:
            why = f'FALLITO in {phase.__name__}: {type(error).__name__}, {lab.sanitized(str(error))}'
            print(why, flush=True)
            lab.report()
            # Ripetuto in fondo: nel log della CI è la prima cosa che si legge.
            sys.exit(why)
        finally:
            lab.remove()
    print(f'Fasi riuscite: {len(phases)} su {len(planned)}. ' + (f'PROVA NON COMPLETA, saltate: {", ".join(options.skip)}. ' if options.skip else '')
          + 'Progetto, volumi e segreti di prova eliminati.')


if __name__ == '__main__':
    main()
