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
import json
import os
from pathlib import Path
import secrets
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
    ('quality', 'postgres'), ('quality', 'rabbitmq'), ('maintenance', 'postgres'), ('maintenance', 'rabbitmq'))}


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
        self.shown = ''
        self.known = set()
        checks.authority(self.authority)
        self.secure = ssl.create_default_context(cafile=self.authority / 'ca.pem')

    def name(self, service):
        return f'{self.project}-{service}-1'

    def run(self, *arguments, refused=False):
        """Il programma come lo usa una persona. Ciò che scrive si conserva, per cercarvi segreti alla fine."""
        started = time.monotonic()
        result = stack.command(sys.executable, str(ROOT / 'tools/production/stack.py'), *arguments, '--progetto', self.project, '--segreti', str(self.folder))
        text = result.stdout + result.stderr
        self.shown += text
        require((result.returncode != 0) == refused, f'stack.py {arguments[0]}: esito inatteso {result.returncode}\n{self.clean(text)[-3000:]}')
        return text, time.monotonic() - started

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
        """Messaggi pronti in una coda; None se il broker non risponde ancora."""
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
            require(answer.getheader('Strict-Transport-Security') is None, f'HSTS presente in {url.path}')
            return answer.status, json.loads(content) if content and 'json' in (answer.getheader('Content-Type') or '') else content
        finally:
            connection.close()

    def expect(self, status, address, *arguments, **options):
        found, body = self.request(address, *arguments, **options)
        code = f', {body.get("code")}' if isinstance(body, dict) else ''
        require(found == status, f'{urllib.parse.urlparse(address).path}: atteso {status}, ricevuto {found}{code}')
        return body

    def administrator(self, name, password, realm='protoforge'):
        # Il token si chiede a master sulla porta della console, l'unica che lo offre.
        return stack.provisioning.Realm(CONSOLE_REALMS + realm, name, password, self.secure)

    def remove(self):
        require(self.project.startswith(PREFIX), 'progetto non di prova')
        stack.Stack(self.folder, self.project, self.commit).compose('down', '--volumes', '--remove-orphans', '--timeout', '5')


class Session:
    """Una persona nel browser: accesso dalla pagina di Keycloak con Authorization Code e PKCE, tutto attraverso Nginx."""
    def __init__(self, lab):
        self.lab = lab
        self.opener = urllib.request.build_opener(access.smoke.NoRedirect(), urllib.request.HTTPSHandler(context=lab.secure),
                                                  urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar(policy=access.smoke.LocalhostCookiePolicy())))

    def open(self, address, form=None):
        try:
            answer = self.opener.open(address, form and urllib.parse.urlencode(form).encode(), timeout=20)
        except urllib.error.HTTPError as error:
            answer = error
        with answer:
            require('Strict-Transport-Security' not in answer.headers, 'HSTS nella pagina di accesso')
            return answer.status, answer.headers.get('Location'), answer.read().decode(errors='replace')

    def page(self):
        self.verifier = secrets.token_urlsafe(48)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(self.verifier.encode()).digest()).decode().rstrip('=')
        address = REALM + '/protocol/openid-connect/auth?' + urllib.parse.urlencode(dict(
            client_id='protoforge-frontend', response_type='code', scope='openid profile', redirect_uri=SITE + '/auth/callback',
            state='prova', code_challenge_method='S256', code_challenge=challenge))
        status, _, text = self.open(address)
        require(status == 200, f'pagina di accesso: HTTP {status}')
        return access.Page(address, status, text)

    def sign_in(self, name, password):
        """Il token, oppure None se le credenziali sono rifiutate."""
        form = self.page().forms['kc-form-login']
        require(form['action'].startswith(REALM + '/'), 'il modulo di accesso porta a un altro indirizzo')
        status, location, _ = self.open(form['action'], dict(form['fields'], username=name, password=password))
        if status == 200:
            return None
        require(status == 302 and location.startswith(SITE + '/auth/callback?'), f'ritorno inatteso dall\'accesso: HTTP {status}')
        code = urllib.parse.parse_qs(urllib.parse.urlparse(location).query)['code'][0]
        status, _, text = self.open(REALM + '/protocol/openid-connect/token', dict(
            grant_type='authorization_code', client_id='protoforge-frontend', redirect_uri=SITE + '/auth/callback', code=code, code_verifier=self.verifier))
        require(status == 200, f'scambio del codice: HTTP {status}')
        return json.loads(text)['access_token']


# -- fasi --------------------------------------------------------------------------------------------------------

def first_start(lab):
    lab.run('segreti')
    checks.certificate(lab.authority, lab.folder)
    first = {name: value for name, value in lab.secrets().items()}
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


def networks(lab):
    def reaches(service, host, port):
        attempt = f'nc -w 2 {host} {port} </dev/null' if service == 'nginx' else f'exec 3<>/dev/tcp/{host}/{port}'
        shell = ('sh',) if service == 'nginx' else ('timeout', '2', 'bash')
        return stack.command('docker', 'exec', lab.name(service), *shell, '-c', attempt).returncode == 0
    pairs = [(a, b) for a in SERVICES for b in SERVICES if a != b]
    with ThreadPoolExecutor(16) as pool:
        found = {pair for pair, yes in zip(pairs, pool.map(lambda pair: reaches(*pair, PORT[pair[1]]), pairs)) if yes}
        expected = {pair for pair in pairs if frozenset(pair) in TALK}
        require(found == expected, f'collegamenti inattesi {sorted(found - expected)}, mancanti {sorted(expected - found)}')
        ok('AC15-10', f'reti separate: {len(pairs)} direzioni provate, {len(expected)} aperte e tutte necessarie')
        # Con l'indirizzo numerico: un nome non risolto non basterebbe a dire che l'uscita è chiusa.
        address = socket.getaddrinfo('github.com', 443, socket.AF_INET)[0][4][0]
        out = {service for service, yes in zip(SERVICES, pool.map(lambda s: reaches(s, address, 443), SERVICES)) if yes}
    require(out == {'keycloak'} and reaches('keycloak', 'github.com', 443), f'uscita verso Internet da: {sorted(out)}')
    ok('AC15-10', 'verso Internet esce soltanto Keycloak')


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
    create_user(lab.administrator(*lab.admin), *lab.person, ['production', 'maintenance'])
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
        result = stack.command(sys.executable, str(ROOT / 'tools/development/provision-identity-providers.py'), '--production', '--config', str(file),
                               '--admin', lab.admin[0], *options, env=dict(os.environ, KEYCLOAK_ADMIN_PASSWORD=lab.admin[1]))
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


def machine(lab, event):
    """Un comando di Manutenzione mentre Produzione è spenta: l'evento resta in attesa nel broker."""
    token = lab.token()
    docker('stop', lab.name('production'))
    path = f'{SITE}/api/maintenance/machines/MC-SAW-01/stoppages/1'
    if event == 'fermo':
        status, _ = lab.request(path, 'PUT', dict(reason='BREAKDOWN', description='Prova dello stack'), token)
    else:
        status, _ = lab.request(path + '/restoration', 'PUT', dict(workPerformed='Prova dello stack'), token)
    require(status in (200, 201), f'{event} non registrato: HTTP {status}')
    until('evento in attesa nel broker', lambda: lab.waiting('production.maintenance-events') == 1, 30)


def stopped_machines(lab):
    return [m['machineId'] for m in lab.expect(200, SITE + '/api/production/machine-stoppages', token=lab.token())['machineStoppages']]


def survived(lab, how, machines):
    """Dopo ogni ripartenza: stessi dati, stesse persone, console configurata e primo amministratore assente."""
    require(lab.healthy(), 'stack non sano')
    until('messaggio consegnato', lambda: stopped_machines(lab) == machines and lab.waiting('production.maintenance-events') == 0, 30)
    lab.expect(200, f'{SITE}/api/production/work-orders/{lab.order}', token=lab.token())
    require(stock(lab) == lab.stock and set(Session(lab).page().buttons) == {'google'}, 'scorte o provider cambiati')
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


def unable_to_start(lab):
    """Un servizio che non può partire: il messaggio dice quale e perché, senza mostrare il segreto."""
    file = lab.folder / 'QUALITY_DB_PASSWORD'
    right = stack.value_of(file)
    lab.known.add(right)
    checks.put(file, lab.secret())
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
    docker('rm', '-f', lab.name('quality'))
    lab.start()
    ok('AC15-10', 'servizio che non parte: il messaggio nomina soltanto lui e mostra il suo log; corretto il valore, lo stesso comando completa')


def secrecy(lab):
    texts = {'uscite del programma': lab.shown, 'docker inspect': docker('inspect', *map(lab.name, SERVICES))}
    for service in SERVICES:
        result = stack.command('docker', 'logs', lab.name(service))
        texts[f'log di {service}'] = result.stdout + result.stderr
        # Argomenti e, per confronto, nessuna variabile: l'ambiente di un processo è visibile solo al suo utente e a root.
        texts[f'argomenti in {service}'] = docker('exec', lab.name(service), 'sh', '-c', 'cat /proc/[0-9]*/cmdline 2>/dev/null | tr "\\0" " "; true')
    values = lab.secrets()
    # Non è un segreto ma un identificativo: compare negli indirizzi delle API di amministrazione, come quello di ogni utente.
    del values[stack.SUBJECT]
    values['chiave del certificato'] = (lab.folder / stack.KEY).read_text().splitlines()[5]
    found = [f'{name} in {where}' for name, value in values.items() for where, text in texts.items() if value in text]
    require(not found, f'segreti visibili: {found}')
    ok('AC15-36', f'{len(values)} segreti cercati in docker inspect, argomenti, log e uscite del programma: nessuno presente')


def memory(lab):
    """Lettura breve: a riposo, dopo un carico di letture, picchi e contatori del kernel."""
    def read(file):
        return {s: docker('exec', lab.name(s), 'cat', f'/sys/fs/cgroup/{file}').split() for s in SERVICES}
    before, token = read('memory.current'), lab.token()
    addresses = [f'{SITE}/api/production/work-orders/{lab.order}', SITE + '/api/production/machine-stoppages', SITE + '/api/maintenance/machines',
                 SITE + '/', REALM + '/.well-known/openid-configuration']
    end, count = time.monotonic() + 10, 0
    with ThreadPoolExecutor(8) as pool:
        while time.monotonic() < end:
            answers = list(pool.map(lambda n: lab.request(addresses[n % len(addresses)], token=token)[0], range(80)))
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


PHASES = (first_start, hardening, networks, identity, personal_administrator, providers, initial_stock, reservation, memory, restart, recreate,
          interrupted_configuration, crash, unable_to_start, secrecy)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--revision', help='commit delle immagini, se diverso da quello corrente')
    parser.add_argument('--skip', choices=[phase.__name__ for phase in PHASES[8:]], action='append', default=[], help='salta questa fase; si può ripetere')
    parser.add_argument('--until', choices=[phase.__name__ for phase in PHASES], help='si ferma dopo questa fase')
    options = parser.parse_args()
    commit = options.revision or stack.command('git', '-C', str(ROOT), 'rev-parse', 'HEAD').stdout.strip()
    with tempfile.TemporaryDirectory(prefix='protoforge-stack-') as folder:
        lab = Lab(Path(folder), commit)
        lab.folder.mkdir()
        lab.configuration = json.loads(stack.Stack(lab.folder, lab.project, commit).compose('config', '--format', 'json').stdout)
        lab.token = lambda: Session(lab).sign_in(*lab.person)
        try:
            for phase in (phase for phase in PHASES if phase.__name__ not in options.skip):
                started = time.monotonic()
                phase(lab)
                print(f'  ({phase.__name__}: {time.monotonic() - started:.0f} s)', flush=True)
                if phase.__name__ == options.until:
                    break
        except (Failed, access.Failed, stack.Refused, urllib.error.URLError, OSError) as error:
            sys.exit(f'FALLITO in {phase.__name__}: {lab.clean(str(error))}')
        finally:
            lab.remove()
    print('Prova dello stack riuscita' + (f', senza le fasi {options.skip}' if options.skip else '') + '. Progetto, volumi e segreti di prova eliminati.')


if __name__ == '__main__':
    main()
