#!/usr/bin/env python3
"""Prova le sei immagini production già costruite con tools/development/build-images.py.

Gruppi: contenuto, pagine, login, servizi, keycloak. Senza --only li esegue tutti. Avvia un servizio Java alla volta,
con PostgreSQL, RabbitMQ e chiavi di firma creati qui e rimossi alla fine. Richiede Docker, openssl e, per il login,
Chrome o Chromium. Non stampa token o password e non usa altri container, volumi o configurazioni del PC.
"""
import argparse
import base64
from contextlib import contextmanager
import http.client
import http.server
import importlib.util
import io
import json
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.parse
import uuid
import zipfile

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('build_images', ROOT / 'tools/development/build-images.py')
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)

PREFIX = f'protoforge-tsk15-a-prove-{uuid.uuid4().hex[:8]}'
SOURCE = 'https://github.com/Frero0/ProtoForge'
ISSUER = 'https://localhost/identity/realms/protoforge'
# Lettura che ogni servizio concede al ruolo indicato.
READS = dict(production=(8080, 'production', '/api/production/diagnostics'),
             inventory=(8081, 'inventory', '/api/inventory/materials/MAT-DEMO-AL/stock'),
             quality=(8082, 'quality', '/api/quality/lots'),
             maintenance=(8083, 'maintenance', '/api/maintenance/machines'))
# Password pubbliche di sviluppo ammesse: solo qui, nel file che il profilo production sostituisce.
SETTINGS = 'app/service.jar!BOOT-INF/classes/application.properties'
DEVELOPMENT = {('production', SETTINGS): {'production-local-only', 'production-broker-local-only'},
               ('inventory', SETTINGS): {'inventory-local-only'},
               ('quality', SETTINGS): {'quality-local-only', 'quality-broker-local-only'},
               ('maintenance', SETTINGS): {'maintenance-local-only', 'maintenance-broker-local-only'}}
CREDENTIALS = re.compile(rb'-----BEGIN [A-Z ]*PRIVATE KEY-----\s+(?:[A-Za-z0-9+/=]+\s+){2,}|gh[pousr]_[A-Za-z0-9]{36}'
                         rb'|github_pat_[A-Za-z0-9_]{50,}|(?<![0-9A-Z])AKIA[0-9A-Z]{16}(?![0-9A-Z])|GOCSPX-[A-Za-z0-9_-]{20,}|[a-z0-9-]+-local-only')
# Quasi nessun file contiene uno di questi testi: cercarli prima rende la ricerca molto più veloce.
MARKS = (b'PRIVATE KEY-----', b'ghp_', b'gho_', b'ghu_', b'ghs_', b'ghr_', b'github_pat_', b'AKIA', b'GOCSPX-', b'-local-only')
# Chiavi dimostrative pubbliche dentro librerie di terzi, ammesse una per una con la loro impronta.
KNOWN_KEYS = {'09cd48c2fbe44bf1', 'ac1e3b0c79d47689', 'd1dc75186fa035ad', '7f173f65ea04836d', 'c41dc6cc1361b41b', 'a3d8965527fc3e07',  # GnuTLS
              '9323acbbecd99641'}  # Netty
ASSIGNMENT = re.compile(r'(?i)[a-z_.-]*(?:password|secret|token|credential)[a-z_.-]*\s*[=:]\s*\S+')
PRIVATE_NAME = re.compile(r'(?i)(^|/)(\.env[^/]*|\.git|\.netrc|\.npmrc|id_(rsa|ed25519|ecdsa)|[^/]+\.(key|pem|p12|pfx|jks|keystore))(/|$)')
PUBLIC_CERTIFICATES = ('etc/ssl/', 'etc/ssl1.1/', 'etc/pki/', 'usr/share/ca-certificates/', 'usr/lib/ssl/')


class Failed(Exception):
    """Fallimento descritto senza valori riservati."""


def require(condition, message):
    if not condition:
        raise Failed(message)


def ok(criterion, message):
    print(f'{criterion} · {message}: riuscito', flush=True)


def docker(*arguments, check=True, **options):
    result = subprocess.run(['docker', *arguments], capture_output=True, text=True, **options)
    # Gli argomenti possono contenere una password di prova: si nomina solo il comando.
    require(not check or result.returncode == 0, f'docker {arguments[0]} non riuscito: {result.stderr.strip()[-400:]}')
    return result


def until(what, condition, seconds=90):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if value := condition():
            return value
        time.sleep(.3)
    raise Failed(f'non osservato in tempo: {what}')


def get(port, path, token=None, host='127.0.0.1'):
    connection = http.client.HTTPConnection(host, port, timeout=10)
    try:
        connection.request('GET', path, headers={'Authorization': f'Bearer {token}'} if token else {})
        response = connection.getresponse()
        return response.status, {k.lower(): v for k, v in response.getheaders()}, response.read()
    finally:
        connection.close()


class Stand:
    """Rete e container di una prova, tutti con lo stesso prefisso e rimossi insieme."""
    def __init__(self, revision):
        self.revision, self.names = revision, []

    def __enter__(self):
        docker('network', 'create', PREFIX)
        return self

    def __exit__(self, kind, *_):
        if kind and self.names:
            print(f'Ultime righe di {self.names[-1]}:', *self.logs(self.names[-1]).splitlines()[-15:], sep='\n  ', file=sys.stderr)
        for name in reversed(self.names):
            docker('rm', '-f', '-v', name, check=False)
        docker('network', 'rm', PREFIX, check=False)

    def image(self, component):
        return build.image(component, self.revision)

    def run(self, alias, image, *options, command=()):
        name = f'{PREFIX}-{alias}'
        self.names.append(name)
        docker('run', '-d', '--name', name, '--network', PREFIX, '--network-alias', alias, *options, image, *command)
        return name

    def remove(self, name):
        docker('rm', '-f', '-v', name)
        self.names.remove(name)

    @staticmethod
    def port(name, inner):
        return int(docker('port', name, f'{inner}/tcp').stdout.split()[0].rsplit(':', 1)[1])

    @staticmethod
    def logs(name):
        result = docker('logs', name, check=False)
        return result.stdout + result.stderr


# -- contenuto ---------------------------------------------------------------------------------------------------

def content(revision, expected, build_log):
    for component in build.COMPONENTS:
        source = (ROOT / f'infra/images/{component}/Dockerfile').read_text()
        bases = re.findall(r'^FROM (\S+)', source, re.M)
        require(bases and all(re.fullmatch(r'[a-z./-]+:\d+\.\d+[\w.-]*@sha256:[0-9a-f]{64}', b) for b in bases),
                f'{component}: base senza versione precisa e digest')
        image = build.image(component, revision)
        details = json.loads(docker('image', 'inspect', image).stdout)[0]
        user = details['Config'].get('User', '')
        # Letto dal processo, non dalla dichiarazione.
        effective = docker('run', '--rm', '--network', 'none', '--entrypoint', 'sh', image, '-c',
                           'while read k v r; do if [ "$k" = Uid: ]; then echo $v; fi; done </proc/self/status').stdout.strip()
        require(re.fullmatch(r'[1-9]\d*(:\d+)?', user) and effective == user.split(':')[0],
                f'{component}: utente dichiarato «{user}», effettivo «{effective}»')
        labels = details['Config'].get('Labels') or {}
        require(labels.get('org.opencontainers.image.revision') == revision
                and labels.get('org.opencontainers.image.source') == SOURCE, f'{component}: etichette OCI inattese')
        ok('AC15-01', f'{component}, utente {effective}, {details["Size"] / 1e6:.0f} MB secondo Docker')
    with tempfile.TemporaryDirectory() as folder:
        for component in (*build.SERVICES, 'frontend'):
            copied = extract(build.image(component, revision), component, Path(folder))
            actual = build.tree_digest(copied) if copied.is_dir() else build.hashlib.sha256(copied.read_bytes()).hexdigest()
            require(actual == (expected.get(component) or build.digest(component)), f'{component}: impronta diversa da quella attesa')
            ok('AC15-03', f'{component}, impronta {actual[:12]}… uguale a quella ' + ('ricevuta' if component in expected else 'del file locale'))
    context()
    found, scanned = {}, {}
    libraries.clear()
    for component in build.COMPONENTS:
        scan(component, build.image(component, revision), found, scanned)
    if build_log:
        text = build_log.read_bytes()
        require(text and not CREDENTIALS.search(text), 'credenziali nel log della costruzione')
        ok('AC15-08', 'nessuna credenziale nel log della costruzione')
    unexpected = sorted(f'{c}: {p}' for c, p in found.keys() | DEVELOPMENT.keys() if found.get((c, p)) != DEVELOPMENT.get((c, p)))
    require(not unexpected, f'password di sviluppo diverse dalle eccezioni previste in {unexpected}')
    ok('AC15-08', f'{len(scanned)} strati e sei storie senza segreti; restano solo le password pubbliche previste nei quattro JAR')


def extract(image, component, folder):
    name = docker('create', image).stdout.strip()
    try:
        source, target = ('/srv/protoforge', folder / 'dist') if component == 'frontend' else ('/app/service.jar', folder / f'{component}.jar')
        docker('cp', f'{name}:{source}', str(target))
        return target
    finally:
        docker('rm', name)


def context():
    """Tutto ciò che .dockerignore lascia passare, qualunque cosa ci sia nella cartella."""
    tag = f'{PREFIX}-contesto'
    docker('build', '--tag', tag, '--file', '-', str(ROOT), input='FROM scratch\nCOPY . /\n')
    try:
        name = docker('create', tag, 'nessuno').stdout.strip()
        try:
            data = subprocess.run(['docker', 'export', name], check=True, capture_output=True).stdout
        finally:
            docker('rm', name)
    finally:
        docker('rmi', tag, check=False)
    allowed = re.compile(r'backend/services/\w+/target/\w+-0\.0\.1-SNAPSHOT\.jar|frontend/dist/.+|infra/images/frontend/nginx\.conf'
                         r'|\.dockerenv|(dev|etc|proc|sys)(/.*)?')
    names = [m.name for m in tarfile.open(fileobj=io.BytesIO(data)) if not m.isdir()]
    extra = [n for n in names if not allowed.fullmatch(n)]
    require('infra/images/frontend/nginx.conf' in names and not extra, f'nel contesto entra anche {extra[:5]}')
    ok('AC15-08', 'nel contesto della costruzione entrano solo JAR, frontend compilato e configurazione di Nginx')


def scan(component, image, found, scanned):
    with tempfile.TemporaryFile() as saved:
        subprocess.run(['docker', 'save', image], check=True, stdout=saved)
        saved.seek(0)
        archive = tarfile.open(fileobj=saved)
        manifest = json.load(archive.extractfile('manifest.json'))[0]
        config = json.load(archive.extractfile(manifest['Config']))
        history = '\n'.join(json.dumps(h) for h in config['history']) + json.dumps(config['config'])
        suspicious = [m.group().split('=')[0] for m in ASSIGNMENT.finditer(history)]
        require(not suspicious and not CREDENTIALS.search(history.encode()), f'{component}: nella storia compare {suspicious}')
        for layer in manifest['Layers']:
            # Gli strati comuni alle immagini si leggono una volta sola.
            key = config['rootfs']['diff_ids'][manifest['Layers'].index(layer)]
            if key in scanned:
                continue
            scanned[key] = component
            with tarfile.open(fileobj=archive.extractfile(layer)) as files:
                for member in files:
                    path = member.name.removeprefix('./')
                    require(path.startswith(PUBLIC_CERTIFICATES) or not PRIVATE_NAME.search(path), f'{component}: file riservato {path}')
                    if member.isfile():
                        inspect(component, path, files.extractfile(member).read(), found)


libraries = set()


def inspect(component, path, data, found):
    if path.endswith('.jar') and '!' in path:
        # I quattro servizi contengono quasi le stesse librerie: ognuna si legge una volta.
        key = build.hashlib.sha256(data).digest()
        if key in libraries:
            return
        libraries.add(key)
    for match in CREDENTIALS.finditer(data) if any(mark in data for mark in MARKS) else ():
        if build.hashlib.sha256(match.group()).hexdigest()[:16] in KNOWN_KEYS:
            continue
        value = match.group().decode(errors='replace')
        require(value.endswith('-local-only'), f'{component}: credenziale in {path}')
        found.setdefault((component, path), set()).add(value)
    if path.endswith('.jar'):
        with zipfile.ZipFile(io.BytesIO(data)) as nested:
            for name in nested.namelist():
                if not name.endswith('/'):
                    inspect(component, f'{path}!{name}', nested.read(name), found)


# -- frontend ----------------------------------------------------------------------------------------------------

def start_frontend(stand, alias='frontend', *options):
    # File system in sola lettura: fuori da /tmp Nginx non scrive.
    name = stand.run(alias, stand.image('frontend'), '--read-only', '--tmpfs', '/tmp', '-p', '127.0.0.1::8080', *options)
    port = stand.port(name, 8080)
    until('frontend pronto', lambda: reachable(port, '/'), 20)
    return name, port


def reachable(port, path):
    try:
        return get(port, path)[0] == 200
    except (OSError, http.client.HTTPException):
        return False


def pages(stand):
    name, port = start_frontend(stand)
    index = get(port, '/')[2]
    for path in ('/', '/commesse', '/commesse/1e230650-4da9-4c06-9647-f41fd5062001/lavorazioni', '/manutenzione/macchine/MAC-01',
                 '/auth/callback?code=riservato-di-prova'):
        status, headers, body = get(port, path)
        require(status == 200 and body == index and headers['cache-control'] == 'no-cache', f'{path} non restituisce la pagina: {status}')
    script = re.search(rb'src="(/assets/[^"]+\.js)"', index).group(1).decode()
    status, headers, body = get(port, script)
    require(status == 200 and 'javascript' in headers['content-type'] and 'immutable' in headers['cache-control'], 'script non servito')
    require(not re.search(rb'5173|8180|protoforge-local|frontend-local|https://localhost', body), 'indirizzi di sviluppo o production nel file compilato')
    require('Ambiente locale'.encode() not in body, 'il fondo pagina di sviluppo è nel file compilato')
    require(get(port, '/favicon.svg')[0] == 200, 'icona non servita')
    for path in ('/assets/manca.js', '/manca.svg', '/assets/', '/api', '/api/production/resources', '/api/inventory/x.json', '/%61pi/quality/lots',
                 '/identity', '/identity/realms/protoforge', '/.env', '/nginx.conf'):
        status, _, body = get(port, path)
        require(status == 404 and body != index, f'{path} risponde {status} invece di 404')
    require('riservato-di-prova' not in stand.logs(name), 'il codice di accesso è finito nel log')
    ok('Frontend', 'pagine con index.html, 404 per file mancanti e API, nessun indirizzo o testo di sviluppo nei file, nessun codice nel log')
    stand.remove(name)


# -- login da due indirizzi --------------------------------------------------------------------------------------

class BrowserServer(http.server.ThreadingHTTPServer):
    """Chiudendosi, il browser interrompe le connessioni aperte: solo questo non è un errore da mostrare."""
    def handle_error(self, request, client_address):
        if not isinstance(sys.exception(), (ConnectionResetError, ConnectionAbortedError, BrokenPipeError)):
            super().handle_error(request, client_address)


def login(stand):
    browser = next(filter(None, map(shutil.which, ('google-chrome', 'google-chrome-stable', 'chrome', 'chromium', 'chromium-browser'))), None)
    require(browser, 'serve Chrome o Chromium')
    name, port = start_frontend(stand)
    asked = []

    class Entrance(http.server.BaseHTTPRequestHandler):
        """Inoltra tutto all'immagine e fa le veci di Keycloak sotto /identity."""
        def do_GET(self):
            url = urllib.parse.urlparse(self.path)
            if url.path.startswith('/identity/'):
                origin = f'http://{self.headers["Host"]}'
                issuer = f'{origin}/identity/realms/protoforge'
                asked.append((origin, url.path, dict(urllib.parse.parse_qsl(url.query))))
                metadata = dict(issuer=issuer, authorization_endpoint=f'{issuer}/protocol/openid-connect/auth',
                                token_endpoint=f'{issuer}/protocol/openid-connect/token')
                found = url.path.endswith('/.well-known/openid-configuration')
                self.answer(200, 'application/json' if found else 'text/plain', json.dumps(metadata).encode() if found else b'login')
            else:
                try:
                    status, headers, body = get(port, self.path)
                except OSError as error:
                    # Un'interruzione dal lato dell'immagine non va confusa con quella del browser.
                    raise RuntimeError('immagine del frontend non raggiungibile') from error
                self.answer(status, headers.get('content-type', 'text/plain'), body)

        def answer(self, status, kind, body):
            self.send_response(status)
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_):
            pass

    server = BrowserServer(('127.0.0.1', 0), Entrance)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        for host in ('localhost', '127.0.0.1'):
            origin = f'http://{host}:{server.server_port}'
            asked.clear()
            with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
                # Una pagina riservata porta da sola al login.
                process = subprocess.Popen([browser, '--headless=new', '--no-first-run', '--disable-gpu', '--disable-extensions',
                                            '--remote-debugging-port=0', f'--user-data-dir={profile}', f'{origin}/commesse'],
                                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                try:
                    auth = until(f'login da {origin}', lambda: [a for a in asked if a[1].endswith('/protocol/openid-connect/auth')], 40)[0]
                finally:
                    process.terminate()
                    try:
                        process.wait(10)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()
            require({a[0] for a in asked} == {origin}, f'{origin}: richieste a un altro indirizzo')
            require({a[1] for a in asked} == {f'/identity/realms/protoforge/{p}' for p in ('.well-known/openid-configuration', 'protocol/openid-connect/auth')},
                    f'{origin}: percorsi inattesi sotto /identity')
            query = auth[2]
            require(query.get('client_id') == 'protoforge-frontend' and query.get('redirect_uri') == f'{origin}/auth/callback'
                    and query.get('code_challenge_method') == 'S256', f'{origin}: client, ritorno o PKCE inattesi')
            ok('AC15-05', f'da {host} il login va a {host}, client protoforge-frontend, ritorno a {host}')
    finally:
        server.shutdown()
        stand.remove(name)


# -- servizi -----------------------------------------------------------------------------------------------------

def encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()


class Keys:
    """Chiave di firma creata con openssl e indirizzo interno da cui i servizi leggono la parte pubblica."""
    def __init__(self, folder):
        self.path = folder / 'firma.pem'
        subprocess.run(['openssl', 'genrsa', '-out', str(self.path), '2048'], check=True, capture_output=True)
        modulus = subprocess.run(['openssl', 'rsa', '-in', str(self.path), '-noout', '-modulus'], check=True, capture_output=True, text=True).stdout
        number = bytes.fromhex(modulus.strip().split('=')[1])
        self.public = folder / 'jwks.json'
        self.public.write_text(json.dumps(dict(keys=[dict(kty='RSA', use='sig', alg='RS256', kid='prova', n=encode(number), e='AQAB')])))
        self.public.chmod(0o644)

    def token(self, service, role, issuer=ISSUER, audience=None):
        now = int(time.time())
        claims = dict(iss=issuer, aud=audience or f'protoforge-{service}', sub='prova', iat=now - 5, exp=now + 300, realm_access=dict(roles=[role]))
        body = '.'.join(encode(json.dumps(part).encode()) for part in (dict(alg='RS256', kid='prova'), claims))
        signature = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', str(self.path)], input=body.encode(), check=True, capture_output=True).stdout
        return f'{body}.{encode(signature)}'


def required(service):
    text = (ROOT / f'backend/services/{service}/src/main/resources/application-production.properties').read_text()
    return re.search(r'^deployment\.required=(.+)$', text, re.M).group(1).split(',')


def services(stand):
    broker = json.loads((ROOT / 'infra/rabbitmq/definitions.json').read_text())
    # Password casuali, tranne quelle del broker: le definizioni versionate ne contengono le impronte.
    passwords = {s: secrets.token_urlsafe(24) for s in READS}
    require({f'{s}-service' for s in READS if s != 'inventory'} <= {u['name'] for u in broker['users']}, 'utenti del broker inattesi')
    with tempfile.TemporaryDirectory() as temporary:
        folder = Path(temporary)
        keys = Keys(folder)
        initial = [option for s in READS for option in ('-e', f'{s.upper()}_DB_NAME={s}', '-e', f'{s.upper()}_DB_USER={s}_app', '-e', f'{s.upper()}_DB_PASSWORD={passwords[s]}')]
        scripts = [option for p in sorted((ROOT / 'infra/postgres').glob('*.sh')) for option in ('-v', f'{p}:/docker-entrypoint-initdb.d/{p.name}:ro')]
        database = stand.run('postgres', 'postgres:18.7', '-e', 'POSTGRES_USER=postgres_admin', '-e', f'POSTGRES_PASSWORD={secrets.token_urlsafe(24)}',
                             '-e', 'POSTGRES_DB=postgres', *initial, *scripts)
        rabbit = stand.run('rabbitmq', 'rabbitmq:4.4.2-management', '--hostname', 'rabbitmq',
                           '-v', f'{ROOT}/infra/rabbitmq/protoforge.conf:/etc/rabbitmq/conf.d/20-protoforge.conf:ro',
                           '-v', f'{ROOT}/infra/rabbitmq/definitions.json:/etc/rabbitmq/protoforge-definitions.json:ro')
        # L'immagine del frontend, qui, pubblica solo la chiave: è un altro container della stessa rete.
        neighbour, _ = start_frontend(stand, 'chiavi', '-v', f'{keys.public}:/srv/protoforge/jwks.json:ro')
        # Durante la preparazione PostgreSQL ascolta soltanto sul proprio socket locale.
        until('PostgreSQL pronto', lambda: docker('exec', database, 'pg_isready', '-h', 'postgres', '-U', 'postgres_admin', check=False).returncode == 0)
        until('RabbitMQ pronto', lambda: docker('exec', rabbit, 'bash', '-c', 'exec 3<>/dev/tcp/rabbitmq/5672', check=False).returncode == 0)
        for service in READS:
            check_service(stand, service, keys, folder, neighbour, passwords[service])


def check_service(stand, service, keys, folder, neighbour, password):
    inner, role, path = READS[service]
    upper = service.upper()
    values = {'KEYCLOAK_ISSUER': ISSUER, 'KEYCLOAK_JWKS_URI': 'http://chiavi:8080/jwks.json', f'{upper}_DB_HOST': 'postgres', 'RABBITMQ_HOST': 'rabbitmq',
              'INVENTORY_URL': 'http://inventory:8081', 'INVENTORY_TOKEN_URL': 'http://keycloak:8080/token', 'INVENTORY_SERVICE_SUBJECT': str(uuid.uuid4())}
    hidden = {f'{upper}_DB_PASSWORD': password, f'{upper}_BROKER_PASSWORD': f'{service}-broker-local-only', 'INVENTORY_CLIENT_SECRET': secrets.token_urlsafe(24)}
    names = required(service)
    require(set(names) <= values.keys() | hidden.keys(), f'{service}: valori obbligatori sconosciuti alla prova')
    limits = ['--memory', '512m', '--memory-swap', '512m', '--read-only', '--tmpfs', '/tmp']
    plain = [option for n in names if n in values for option in ('-e', f'{n}={values[n]}')]
    mounts = {}
    for name in names:
        if name in hidden:
            file = folder / f'{service}-{name}'
            file.write_text(hidden[name] + '\n')
            file.chmod(0o644)
            mounts[name] = ['-v', f'{file}:/run/secrets/{name}:ro']

    def refused(options, missing):
        result = docker('run', '--rm', '--network', 'none', *limits, *options, stand.image(service), check=False)
        output = result.stdout + result.stderr
        require(result.returncode and f'valori mancanti: {", ".join(missing)}\n' in output, f'{service}: avvio senza {missing} non rifiutato come previsto')
        require(not any(v in output for v in (*hidden.values(), *(values[n] for n in names if n in values))), f'{service}: il rifiuto mostra un valore')

    refused([], names)
    last = list(mounts)[-1]
    refused(plain + [o for n, options in mounts.items() if n != last for o in options], [last])
    ok('Avvio', f'{service} rifiuta di partire e nomina ciò che manca, senza valori')

    demo = ['-e', 'INVENTORY_DEMO_LOAD=true'] if service == 'inventory' else []
    name = stand.run(service, stand.image(service), *limits, '-p', f'127.0.0.1::{inner}', *plain, *demo, *(o for options in mounts.values() for o in options))
    port = stand.port(name, inner)

    def ready():
        require(docker('inspect', '--format', '{{.State.Running}}', name).stdout.strip() == 'true', f'{service}: il container si è fermato')
        return reachable(port, '/health')
    until(f'{service} pronto', ready, 120)
    answer = docker('exec', neighbour, 'wget', '-qO-', f'http://{service}:{inner}/health').stdout
    require(json.loads(answer) == {'status': 'UP'}, f'{service}: risposta inattesa a un altro container')
    ok('AC15-07', f'{service} risponde a un altro container, con password lette da file')

    status, _, _ = get(port, path, keys.token(service, role))
    require(status == 200, f'{service}: token giusto, risposta {status}')
    for what, token, reason in (('altro emittente', keys.token(service, role, issuer='http://keycloak:8080/identity/realms/protoforge'), 'iss claim'),
                                ('altra audience', keys.token(service, role, audience='protoforge-altro'), 'aud claim')):
        status, headers, _ = get(port, path, token)
        require(status == 401 and reason in headers.get('www-authenticate', ''), f'{service}: token con {what}, risposta {status}')
    require(get(port, path)[0] == 401, f'{service}: richiesta senza token non rifiutata')
    logs, details = stand.logs(name), docker('inspect', name).stdout
    require('MaxRAMPercentage=50' in logs, f'{service}: limite dello heap non applicato')
    require(not any(v in logs or v in details for v in hidden.values()), f'{service}: una password compare nei log o in docker inspect')
    ok('AC15-06', f'{service} accetta il token giusto e rifiuta con 401 altro emittente e altra audience')
    stand.remove(name)


# -- keycloak ----------------------------------------------------------------------------------------------------

def keycloak(stand):
    password = secrets.token_urlsafe(24)
    database = stand.run('keycloak-db', 'postgres:18.7', '-e', 'POSTGRES_USER=keycloak', '-e', f'POSTGRES_PASSWORD={password}')
    until('PostgreSQL pronto', lambda: docker('exec', database, 'pg_isready', '-h', 'keycloak-db', '-U', 'keycloak', check=False).returncode == 0)
    neighbour, _ = start_frontend(stand, 'vicino')
    name = stand.run('keycloak', stand.image('keycloak'), '--memory', '1024m', '--memory-swap', '1024m', '-e', 'KC_DB_URL=jdbc:postgresql://keycloak-db:5432/keycloak',
                     '-e', 'KC_DB_USERNAME=keycloak', '-e', f'KC_DB_PASSWORD={password}', '-e', 'KC_HOSTNAME=https://localhost/identity', '-e', 'KC_HTTP_ENABLED=true')

    def read(address):
        return docker('exec', neighbour, 'wget', '-qO-', address, check=False).stdout
    until('Keycloak pronto', lambda: '"UP"' in read('http://keycloak:9000/identity/health/ready'), 180)
    metadata = json.loads(read('http://keycloak:8080/identity/realms/master/.well-known/openid-configuration'))
    require(metadata['issuer'] == 'https://localhost/identity/realms/master', 'Keycloak non usa il percorso /identity')
    require('jdbc-postgresql' in stand.logs(name), 'Keycloak non usa PostgreSQL')
    ok('Keycloak', 'parte già costruito, con PostgreSQL, salute e percorso /identity')


GROUPS = dict(contenuto=None, pagine=pages, login=login, servizi=services, keycloak=keycloak)


@contextmanager
def reported():
    try:
        yield
    except (Failed, subprocess.CalledProcessError) as error:
        # Di un comando non riuscito si dice solo quale: gli argomenti possono contenere valori di prova.
        sys.exit(f'FALLITO: {error if isinstance(error, Failed) else "comando " + str(error.cmd[0])}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only', choices=GROUPS, action='append', help='esegue solo questo gruppo; si può ripetere')
    parser.add_argument('--revision', help='commit delle immagini, se diverso da quello corrente')
    parser.add_argument('--expected', action='append', default=[], metavar='COMPONENTE=SHA256', help='impronta ricevuta da chi ha provato il file')
    parser.add_argument('--build-log', type=Path, help='log della costruzione in cui cercare segreti')
    arguments = parser.parse_args()
    revision = arguments.revision or build.git('rev-parse', 'HEAD')
    expected = dict(item.split('=', 1) for item in arguments.expected)
    with reported():
        require(all(re.fullmatch('[0-9a-f]{64}', v) for v in expected.values()), 'impronta attesa mancante o non valida')
        for group in arguments.only or GROUPS:
            if group == 'contenuto':
                content(revision, expected, arguments.build_log)
            else:
                with Stand(revision) as stand:
                    GROUPS[group](stand)


if __name__ == '__main__':
    main()
