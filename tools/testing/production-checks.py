#!/usr/bin/env python3
"""Prova isolata dello stack production: segreti e controllo preliminare di stack.py, un caso per ogni voce, e versioni uguali
a quelle dello stack locale.

Non accende container e non usa Docker: al suo posto c'è una funzione che annota le richieste. Segreti e certificati sono
usa e getta, in una cartella temporanea. Richiede Git e openssl. Funziona su Linux e Windows.
"""
from contextlib import redirect_stdout
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('stack', ROOT / 'tools/production/stack.py')
stack = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stack)

PROJECT = 'protoforge-tsk15-b-isolata'
COMMIT = '0123456789abcdef' * 2 + '01234567'


class Failed(Exception):
    """Fallimento descritto senza valori riservati."""


def require(condition, message):
    if not condition:
        raise Failed(message)


def ok(criterion, message):
    print(f'{criterion} · {message}: riuscito', flush=True)


def put(path, text):
    """Scrive gli stessi byte su ogni sistema."""
    path.write_bytes(text.encode())


def python(script, *arguments, **environment):
    """Come avviare un programma Python della repository e leggerne l'uscita: ogni avvio delle prove passa da qui.

    Se l'uscita non è un terminale, Python scrive nella codifica del sistema, che su Windows non è UTF-8: qui si fissa la stessa
    per chi scrive e per chi legge."""
    return dict(args=[sys.executable, '-u', str(ROOT / script), *map(str, arguments)], env={**os.environ, **environment, 'PYTHONIOENCODING': 'utf-8'},
                text=True, encoding='utf-8', errors='replace')


def internet(engine, out):
    """Chi può uscire verso Internet, secondo il motore che Docker dichiara: l'esito da mostrare, oppure un fallimento.

    Conta dove gira il motore, non il sistema da cui si lancia la prova. Dopo il nome può esserci una variante."""
    desktop = engine.lower().startswith('docker desktop')
    allowed = {'keycloak', 'nginx'} if desktop else {'keycloak'}
    require('keycloak' in out and set(out) <= allowed, f'uscita verso Internet con «{engine}» da: {sorted(out)}; ammessi: {sorted(allowed)}')
    if not desktop:
        return 'verso Internet esce soltanto Keycloak'
    return (f'con «{engine}» il blocco di Nginx verso Internet NON è garantito: in questa prova Nginx {"esce" if "nginx" in out else "non esce"}. '
            'Keycloak esce, come previsto; nessuno degli altri sei container può uscire')


def lifetime(what, expected, token, remaining):
    """La durata scritta nel token, exp - iat, è esatta. Il tempo residuo della risposta si calcola dopo: può mancare qualche secondo."""
    require(token == expected, f'{what}: durata del token {token} secondi, attesi {expected}')
    require(expected - 5 <= remaining <= expected, f'{what}: tempo residuo {remaining} secondi, attesi da {expected - 5} a {expected}')


# -- certificati usa e getta --------------------------------------------------------------------------------------

def openssl(*arguments):
    result = subprocess.run(['openssl', *map(str, arguments)], capture_output=True, text=True)
    require(result.returncode == 0, f'openssl {arguments[0]} non riuscito: {result.stderr.strip()[-300:]}')


def authority(folder):
    """Autorità locale di prova, con le stesse estensioni di quella che crea mkcert."""
    openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '2', '-subj', '/CN=Autorita di prova ProtoForge',
            '-addext', 'basicConstraints=critical,CA:TRUE,pathlen:0', '-addext', 'keyUsage=critical,keyCertSign',
            '-keyout', folder / 'ca-key.pem', '-out', folder / 'ca.pem')


def certificate(authority_folder, target, name='localhost', days=2):
    """Certificato firmato dall'autorità di prova, con i nomi dei file che si chiedono a mkcert."""
    extensions = authority_folder / 'estensioni.txt'
    extensions.write_text(f'subjectAltName=DNS:{name}\nextendedKeyUsage=serverAuth\nkeyUsage=critical,digitalSignature,keyEncipherment\n'
                          'authorityKeyIdentifier=keyid\n')
    openssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/O=Certificato di prova', '-keyout', target / stack.KEY, '-out', authority_folder / 'richiesta.pem')
    openssl('x509', '-req', '-sha256', '-days', days, '-in', authority_folder / 'richiesta.pem', '-CA', authority_folder / 'ca.pem',
            '-CAkey', authority_folder / 'ca-key.pem', '-CAcreateserial', '-extfile', extensions, '-out', target / stack.CERTIFICATE)
    for file in (stack.KEY, stack.CERTIFICATE):
        (target / file).chmod(0o644)


# -- banco di prova ------------------------------------------------------------------------------------------------

class Bench:
    """Una cartella di segreti completa e un Docker finto. Ogni caso parte da una copia integra."""
    def __init__(self, folder):
        self.folder, self.sound, self.calls = folder, folder / 'integra', []
        self.volumes, self.owner, self.docker = '', '', 0
        self.real, stack.command = stack.command, self.command
        # Nessuna porta del PC deve decidere l'esito: si usano due porte libere, tranne nel caso che le riguarda.
        stack.PORTS = {free_port(): 'ingresso', free_port(): 'console'}
        self.run('segreti', self.sound)
        put(self.sound / stack.ADMIN, stack.secrets.token_urlsafe(24) + '\n')
        authority(folder)
        certificate(folder, self.sound)
        self.values = [stack.value_of(self.sound / name) for name in (*stack.RANDOM, stack.SUBJECT, stack.ADMIN)]

    def command(self, *arguments, **options):
        if arguments[0] != 'docker':
            return self.real(*arguments, **options)
        self.calls.append(arguments[1:])
        answers = {'volume': self.volumes, 'ps': self.owner}
        return subprocess.CompletedProcess(arguments, self.docker, answers.get(arguments[1], ''), '')

    def run(self, name, folder, commit=COMMIT):
        """Esegue un comando come dalla riga di comando: esito e tutto ciò che la persona legge."""
        shown = io.StringIO()
        arguments = [name, '--progetto', PROJECT, '--segreti', str(folder)] + (['--commit', commit] if commit else [])
        try:
            with redirect_stdout(shown):
                stack.main(arguments)
        except SystemExit as error:
            return False, f'{shown.getvalue()}{error}'
        return True, shown.getvalue()

    def copy(self):
        target = self.folder / 'caso'
        shutil.rmtree(target, ignore_errors=True)
        shutil.copytree(self.sound, target)
        return target

    def silent(self, output):
        require(not any(value in output for value in self.values), 'il messaggio contiene il valore di un segreto')

    def refused(self, folder, *expected, exactly=True, commit=COMMIT):
        """Il controllo rifiuta, nomina ciò che non va e soltanto quello, e non chiede a Docker di accendere nulla."""
        self.calls.clear()
        success, output = self.run('controlla', folder, commit)
        listed = [line[2:] for line in output.splitlines() if line.startswith('- ')]
        require(not success, f'il controllo doveva rifiutare: {expected}')
        for words in expected:
            require(any(all(word in line for word in words) for line in listed), f'nessuna riga con {words}: {listed}')
        require(not exactly or len(listed) == len(expected), f'attese {len(expected)} righe: {listed}')
        self.silent(output)
        require(not any({'up', 'run', 'start', 'create'} & set(call) for call in self.calls), 'chiesto a Docker di accendere un container')
        return output


def free_port():
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        return probe.getsockname()[1]


# -- casi ----------------------------------------------------------------------------------------------------------

def generation(bench):
    """AC15-12"""
    folder = bench.folder / 'nuova'
    success, output = bench.run('segreti', folder)
    names = (*stack.RANDOM, stack.SUBJECT, stack.DEFINITIONS)
    require(success and all((folder / name).is_file() for name in names), 'segreti non creati')
    values = [stack.value_of(folder / name) for name in names]
    require(not any(value in output for value in values), 'la generazione mostra un segreto')
    require(all(name in output for name in names), 'la generazione non dice quali file ha creato')
    require(len(set(values)) == len(values) and all(len(v) >= 36 for v in values), 'segreti ripetuti o corti')
    require(not (folder / stack.ADMIN).exists(), 'la password del primo amministratore non va generata')
    ok('AC15-12', f'{len(names)} file creati e nominati, nessun valore mostrato')
    before = {name: (folder / name).read_bytes() for name in names}
    success, output = bench.run('segreti', folder)
    require(success and before == {name: (folder / name).read_bytes() for name in names}, 'la ripetizione ha sostituito un segreto')
    ok('AC15-12', 'ripetizione, nessun segreto sostituito')
    (folder / 'QUALITY_DB_PASSWORD').unlink()
    success, output = bench.run('segreti', folder)
    changed = [name for name in names if (folder / name).read_bytes() != before[name]]
    require(success and changed == ['QUALITY_DB_PASSWORD'], f'atteso solo il file mancante, cambiati {changed}')
    ok('AC15-12', 'crea soltanto ciò che manca')
    (folder / 'QUALITY_DB_PASSWORD').unlink()
    bench.volumes = f'{PROJECT}_postgres-data\n'
    success, output = bench.run('segreti', folder)
    bench.volumes = ''
    require(not success and 'QUALITY_DB_PASSWORD' in output and not (folder / 'QUALITY_DB_PASSWORD').exists(), 'segreto ricreato con dati esistenti')
    ok('AC15-12', 'con dati già presenti un segreto perso non si ricrea: va rimesso dalla propria copia')


def permissions(bench):
    """AC15-12"""
    def ignored(name):
        return subprocess.run(['git', '-C', str(ROOT), 'check-ignore', '-q', '--no-index', name]).returncode == 0
    inside = stack.FOLDER.relative_to(ROOT).as_posix()
    require(all(ignored(f'{inside}/{name}') for name in (*stack.RANDOM, stack.SUBJECT, stack.DEFINITIONS, stack.ADMIN, stack.CERTIFICATE, stack.KEY, 'x.commit')),
            'la cartella predefinita non è ignorata da Git')
    rules = [line.strip() for line in (ROOT / '.dockerignore').read_text(encoding='utf-8').splitlines() if line.strip() and not line.startswith('#')]
    require(rules[0] == '*' and not any(rule.startswith('!infra') and rule != '!infra/images/frontend/nginx.conf' for rule in rules),
            'la cartella predefinita può entrare in un\'immagine')
    ok('AC15-12', 'cartella predefinita ignorata da Git ed esclusa dalla costruzione delle immagini')
    visible = ROOT / 'infra/production/cartella-non-ignorata'
    success, _ = bench.run('segreti', visible)
    require(not success and not visible.exists(), 'segreti creati in una cartella che Git non ignora')
    ok('AC15-12', 'rifiuta una cartella della repository non ignorata')
    if os.name != 'posix':
        print('AC15-12 · permessi dei file: non eseguito su Windows, dove i permessi sono quelli della cartella personale')
        return
    folder = bench.copy()
    folder.chmod(0o755)
    bench.refused(folder, ('accessibile ad altri utenti',))
    (folder / stack.KEY).chmod(0o600)
    bench.refused(folder, ('accessibile ad altri utenti',), (stack.KEY, 'non è leggibile dagli utenti dei container'))
    require(bench.run('segreti', folder)[0] and bench.run('controlla', folder)[0], 'il comando segreti non corregge i permessi')
    require(folder.stat().st_mode & 0o777 == 0o700, 'cartella aperta ad altri utenti')
    ok('AC15-12', 'cartella aperta ad altri o chiave illeggibile: rifiutate, e corrette dal comando segreti')


def sound(bench):
    """AC15-11"""
    success, output = bench.run('controlla', bench.copy())
    require(success, f'segreti integri rifiutati: {output}')
    bench.silent(output)
    ok('AC15-11', 'tutto a posto, il controllo riesce')


def each_secret(bench):
    """AC15-11"""
    public = {'INVENTORY_SERVICE_SUBJECT': public_identifier(), stack.ADMIN: 'admin-local-only'}
    for name in (*stack.RANDOM, stack.SUBJECT, stack.ADMIN):
        for problem, change in (('manca', lambda path: path.unlink()), ('è vuoto', lambda path: put(path, '\n')),
                                ('è un valore pubblico', lambda path: put(path, public.get(name, public_value(name)) + '\n'))):
            folder = bench.copy()
            change(folder / name)
            bench.refused(folder, (name, problem))
        ok('AC15-11', f'{name}: mancante, vuoto o pubblico')


def public_value(name):
    """Il valore di sviluppo corrispondente, letto dall'esempio versionato."""
    text = (ROOT / 'infra/.env.example').read_text(encoding='utf-8')
    found = re.search(f'^{name}=(.+)$', text, re.M)
    return found.group(1) if found else 'admin-db-local-only'


def public_identifier():
    text = (ROOT / 'contracts/events/events-demo-data.json').read_text(encoding='utf-8')
    return re.search(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}', text).group()


def every_public_value(bench):
    """AC15-11"""
    texts = [ROOT / name for name in ('infra/.env.example', 'tools/development/rabbitmq-definitions.py', 'infra/keycloak/protoforge-local-realm.json')]
    values = sorted({v for path in texts for v in re.findall(r'[a-z-]+-local-only', path.read_text(encoding='utf-8'))})
    require(len(values) >= 10, f'valori pubblici trovati: {values}')
    for value in values:
        folder = bench.copy()
        put(folder / 'KEYCLOAK_DB_PASSWORD', value + '\n')
        bench.refused(folder, ('KEYCLOAK_DB_PASSWORD', 'pubblico'))
    ok('AC15-11', f'{len(values)} password dimostrative rifiutate anche al posto di un altro segreto')


def malformed(bench):
    """AC15-11"""
    good = stack.secrets.token_urlsafe(24)
    for what, content in (('su due righe', f'{good}\n{good}\n'), ('con uno spazio', f'{good} \n'),
                          ('con un accento', f'{good}à\n'), ('con $', f'{good}$x\n'), ('corta', good[:11] + '\n')):
        folder = bench.copy()
        put(folder / stack.ADMIN, content)
        bench.refused(folder, (stack.ADMIN,))
        ok('AC15-11', f'password scritta a mano {what}: rifiutata con spiegazione')
    folder = bench.copy()
    put(folder / stack.ADMIN, good + '\r\n')
    require(bench.run('controlla', folder)[0] and stack.value_of(folder / stack.ADMIN) == good, 'a capo di Windows non accettato')
    put(folder / 'QUALITY_DB_PASSWORD', good + '\r\n')
    bench.refused(folder, ('QUALITY_DB_PASSWORD',))
    ok('AC15-11', 'a capo di Windows: ammesso nella password scritta a mano, rifiutato nei file generati')
    folder = bench.copy()
    put(folder / stack.SUBJECT, good + '\n')
    bench.refused(folder, (stack.SUBJECT, 'UUID'))
    ok('AC15-11', 'identificativo del service account non valido')


def first_start(bench):
    """AC15-11"""
    folder = bench.copy()
    (folder / stack.ADMIN).unlink()
    bench.refused(folder, (stack.ADMIN, 'manca'))
    bench.volumes = f'{PROJECT}_postgres-data\n'
    success, output = bench.run('controlla', folder)
    bench.volumes = ''
    require(success, f'password iniziale pretesa anche con dati esistenti: {output}')
    ok('AC15-11', 'password del primo amministratore richiesta solo quando non ci sono dati')


def certificates(bench):
    """AC15-11"""
    for name in (stack.CERTIFICATE, stack.KEY):
        folder = bench.copy()
        (folder / name).unlink()
        bench.refused(folder, (name, 'manca'))
        put(folder / name, '')
        bench.refused(folder, ('formato valido',))
        ok('AC15-11', f'{name}: mancante o vuoto')
    folder, other = bench.copy(), bench.folder / 'altro'
    other.mkdir()
    certificate(bench.folder, other)
    shutil.copy(other / stack.KEY, folder / stack.KEY)
    bench.refused(folder, (stack.KEY, 'non è la chiave'))
    ok('AC15-11', 'chiave che non corrisponde al certificato')
    certificate(bench.folder, folder, days=0)
    time.sleep(2)
    bench.refused(folder, (stack.CERTIFICATE, 'scaduto'))
    ok('AC15-11', 'certificato scaduto')
    certificate(bench.folder, folder, name='example.invalid')
    bench.refused(folder, (stack.CERTIFICATE, 'localhost'))
    ok('AC15-11', 'certificato per un altro nome')


def broker(bench):
    """AC15-28"""
    contract = json.loads(stack.rabbit.CONTRACT.read_text(encoding='utf-8'))['x-topology']
    found = json.loads((bench.sound / stack.DEFINITIONS).read_text(encoding='utf-8'))
    versioned = json.loads(stack.rabbit.TARGET.read_text(encoding='utf-8'))
    def without_hashes(value):
        return dict(value, users=[{k: v for k, v in user.items() if k != 'password_hash'} for user in value['users']])
    require(without_hashes(found) == without_hashes(versioned) and found['users'] != versioned['users'], 'topologia o utenti diversi dal contratto')
    salts = {stack.base64.b64decode(user['password_hash'])[:4] for user in found['users']}
    require(len(salts) == len(contract['users']), 'sale ripetuto')
    require(not {user['password_hash'] for user in found['users']} & {user['password_hash'] for user in versioned['users']}, 'hash pubblico')
    again = stack.expected_definitions(bench.sound)
    require(not {u['password_hash'] for u in again['users']} & {u['password_hash'] for u in found['users']}, 'sale non casuale')
    ok('AC15-28', 'topologia, permessi e utenti del contratto, hash dai segreti generati, sale casuale')

    def altered(change):
        folder = bench.copy()
        value = json.loads((folder / stack.DEFINITIONS).read_text(encoding='utf-8'))
        change(value)
        put(folder / stack.DEFINITIONS, json.dumps(value))
        return folder
    folder = bench.copy()
    shutil.copy(stack.rabbit.TARGET, folder / stack.DEFINITIONS)
    bench.refused(folder, (stack.DEFINITIONS, 'non corrisponde'))
    ok('AC15-28', 'definizioni pubbliche dello stack locale rifiutate')
    for what, change in (('permesso', lambda v: v['permissions'][0].update(write='.*')), ('coda', lambda v: v['queues'].pop()),
                         ('collegamento', lambda v: v['bindings'].pop()), ('utente', lambda v: v['users'].append(dict(v['users'][0], name='altro')))):
        bench.refused(altered(change), (stack.DEFINITIONS, 'contratto'))
        ok('AC15-28', f'{what}: differenza dal contratto rifiutata')
    folder = bench.copy()
    (folder / stack.DEFINITIONS).unlink()
    bench.refused(folder, (stack.DEFINITIONS, 'manca'))
    put(folder / 'QUALITY_BROKER_PASSWORD', stack.secrets.token_urlsafe(32) + '\n')
    shutil.copy(bench.sound / stack.DEFINITIONS, folder / stack.DEFINITIONS)
    bench.refused(folder, (stack.DEFINITIONS, 'QUALITY_BROKER_PASSWORD'))
    require(bench.run('segreti', folder)[0] and bench.run('controlla', folder)[0], 'definizioni non riscritte dopo il cambio di una password')
    ok('AC15-28', 'definizioni assenti o rimaste indietro: rifiutate, e riscritte dal comando segreti')


def ports(bench):
    """AC15-11"""
    port = list(stack.PORTS)[0]
    with socket.socket() as busy:
        busy.bind(('127.0.0.1', port))
        busy.listen()
        bench.refused(bench.copy(), (str(port), 'altro programma'))
        bench.owner = 'altro-stack\n'
        bench.refused(bench.copy(), (str(port), 'altro-stack'))
        bench.owner = PROJECT + '\n'
        success, _ = bench.run('controlla', bench.copy())
        bench.owner = ''
        require(success, 'lo stack già acceso impedisce di ripetere l\'avvio')
    ok('AC15-11', 'porta occupata da un programma o da un altro stack; la propria non conta')


def commit(bench):
    """AC15-11"""
    folder = bench.copy()
    bench.refused(folder, ('commit', 'non è indicato'), commit=None)
    for value in ('latest', 'main', COMMIT[:12]):
        bench.refused(folder, ('commit completo',), commit=value)
    ok('AC15-11', 'commit delle immagini assente, abbreviato o sostituito da un nome')


def docker_off(bench):
    """AC15-11"""
    bench.docker = 1
    bench.refused(bench.copy(), ('Docker',))
    bench.docker = 0
    ok('AC15-11', 'Docker assente o spento')


def all_together(bench):
    """AC15-11"""
    folder = bench.copy()
    for name in ('POSTGRES_ADMIN_PASSWORD', stack.ADMIN, stack.CERTIFICATE):
        (folder / name).unlink()
    put(folder / 'QUALITY_DB_PASSWORD', '')
    put(folder / 'INVENTORY_CLIENT_SECRET', 'demo-local-only')
    port = list(stack.PORTS)[1]
    with socket.socket() as busy:
        busy.bind(('127.0.0.1', port))
        busy.listen()
        bench.refused(folder, ('commit',), ('POSTGRES_ADMIN_PASSWORD', 'manca'), ('QUALITY_DB_PASSWORD', 'vuoto'), ('INVENTORY_CLIENT_SECRET', 'pubblico'),
                      (stack.ADMIN, 'manca'), (stack.CERTIFICATE, 'manca'), (str(port), 'occupata'), commit=None)
    ok('AC15-11', 'sette problemi insieme, elencati in una volta sola')
    bench.refused(bench.folder / 'assente', ('manca', 'comando segreti'))
    ok('AC15-11', 'cartella dei segreti assente')


# -- versioni ------------------------------------------------------------------------------------------------------

LOCAL, PRODUCTION, KEYCLOAK = 'infra/compose.yaml', 'infra/production/compose.yaml', 'infra/images/keycloak/Dockerfile'


def different_versions(read):
    """Componenti con una versione diversa fra i due stack. L'impronta di Keycloak è fissata solo in production e non si confronta."""
    def version(path, pattern):
        found = re.findall(pattern, read(path), re.MULTILINE)
        return found[0] if len(found) == 1 else f'non trovata una sola volta in {path}'
    wrong = []
    for name, image, source, start in (('PostgreSQL', 'postgres', PRODUCTION, r'^ +image: '), ('RabbitMQ', 'rabbitmq', PRODUCTION, r'^ +image: '),
                                       ('Keycloak', r'quay\.io/keycloak/keycloak', KEYCLOAK, r'^FROM ')):
        local, production = version(LOCAL, rf'^ +image: {image}:([^\s@]+)'), version(source, rf'{start}{image}:([^\s@]+)')
        if local != production:
            wrong.append(f'{name}: locale {local}, production {production}')
    return wrong


def versions(bench):
    texts = {path: (ROOT / path).read_text(encoding='utf-8') for path in (LOCAL, PRODUCTION, KEYCLOAK)}
    wrong = different_versions(texts.get)
    require(not wrong, 'versioni diverse. ' + '; '.join(wrong))
    for name, path, image in (('PostgreSQL', PRODUCTION, ' postgres:'), ('RabbitMQ', LOCAL, ' rabbitmq:'), ('Keycloak', KEYCLOAK, '/keycloak:')):
        changed = texts[path].replace(image, image + '9')
        found = different_versions({**texts, path: changed}.get)
        require(len(found) == 1 and found[0].startswith(name), f'differenza simulata di {name} non riconosciuta')
    ok('AC15-34', 'PostgreSQL, RabbitMQ e Keycloak uguali allo stack locale; una differenza simulata per ciascuno è riconosciuta')


# -- memoria e reti ------------------------------------------------------------------------------------------------

def memory(bench):
    """Avviso, mai blocco: motore Linux, Docker Desktop e sistema in cui la memoria non si legge."""
    real, folder = stack.command, bench.folder
    def notice(declared, meminfo=None):
        source = folder / 'meminfo'
        source.unlink(missing_ok=True)
        if meminfo is not None:
            put(source, f'MemTotal: 16000000 kB\nMemAvailable: {meminfo} kB\n')
        stack.command = lambda *arguments, **options: subprocess.CompletedProcess(arguments, 0, declared, '')
        stack.MEMINFO = source
        try:
            return stack.memory_notice()
        finally:
            stack.command = real
    gib = 1 << 30
    require(notice(f'Ubuntu 26.04|{16 * gib}', 5 << 20) is None, 'avviso con memoria sufficiente')
    require('disponibile: 3.0 GiB' in notice(f'Ubuntu 26.04|{16 * gib}', 3 << 20), 'avviso assente su Linux')
    require(notice(f'Docker Desktop|{6 * gib}') is None, 'avviso con memoria assegnata sufficiente')
    # Con Docker Desktop conta la memoria assegnata, anche se il PC ne avrebbe altra libera.
    require('assegnata a Docker Desktop: 2.0 GiB' in notice(f'Docker Desktop|{2 * gib}', 12 << 20), 'avviso assente con Docker Desktop')
    require('non leggibile' in notice('Windows|0') and 'non leggibile' in notice('Docker Desktop|'), 'memoria non leggibile non dichiarata')
    ok('Memoria', 'avviso sotto 4 GiB su Linux e con Docker Desktop, dichiarato quando non si può leggere')


def networks(bench):
    require(all(map(stack.private_network, ('10.99', '172.20', '192.168'))), 'rete privata rifiutata')
    require(not any(map(stack.private_network, ('8.8', '172.40', '10', '10.300', '10.1.2', 'a.b'))), 'rete non privata accettata')
    require(stack.same_or_newer('18.7', '18.6') and not stack.same_or_newer('18.6', '18.7') and not stack.same_or_newer('19.0', '18.7'), 'confronto delle versioni')
    ok('Reti', 'accettati solo intervalli privati per --rete; versioni di PostgreSQL confrontate')


def encoding(bench):
    """Un PC che non usa UTF-8, simulato: un messaggio con lettere accentate deve arrivare intero alla prova che lo cerca."""
    before = os.environ.get('PYTHONIOENCODING')
    os.environ['PYTHONIOENCODING'] = 'cp1252'
    try:
        # Una cartella che Git non ignora: il programma la rifiuta subito, senza Docker e senza creare nulla.
        launch = python('tools/production/stack.py', 'segreti', '--progetto', PROJECT, '--segreti', ROOT / 'docs/prova')
        good = subprocess.run(**launch, capture_output=True)
        bad = subprocess.run(**{**launch, 'env': dict(os.environ)}, capture_output=True)
    finally:
        if before is None:
            del os.environ['PYTHONIOENCODING']
        else:
            os.environ['PYTHONIOENCODING'] = before
    require(not (ROOT / 'docs/prova').exists(), 'il comando rifiutato ha creato la cartella')
    require(good.returncode and 'è nella repository' in good.stderr, f'messaggio illeggibile: {good.stderr!r}')
    require(bad.returncode and 'è nella repository' not in bad.stderr, 'la simulazione non riproduce il difetto')
    # Un avvio scritto a parte tornerebbe a dipendere dal PC.
    require('sys.executable' not in (ROOT / 'tools/testing/production-stack.py').read_text(encoding='utf-8'), 'production-stack.py avvia Python senza passare da python()')
    ok('Codifica', 'messaggi letti interi anche se il PC non usa UTF-8; senza la correzione lo stesso caso fallisce')


def egress(bench):
    """La regola sull'uscita verso Internet, senza Docker."""
    linux, forms = 'Ubuntu 26.04.1 LTS', ('Docker Desktop', 'Docker Desktop (containerized)')
    def refused(engine, *out):
        try:
            internet(engine, set(out))
        except Failed:
            return True
        return False
    require(internet(linux, {'keycloak'}) == 'verso Internet esce soltanto Keycloak', 'esito inatteso su Linux')
    require(refused(linux, 'keycloak', 'nginx') and refused(linux), 'su Linux accettata l\'uscita di Nginx o l\'assenza di quella di Keycloak')
    for engine in forms:
        for out, words in (({'keycloak', 'nginx'}, 'Nginx esce'), ({'keycloak'}, 'Nginx non esce')):
            text = internet(engine, out)
            require('NON è garantito' in text and words in text and 'soltanto' not in text, f'{engine}: limite non dichiarato')
        require(refused(engine, 'keycloak', 'nginx', 'production') and refused(engine, 'keycloak', 'postgres') and refused(engine, 'nginx'),
                f'{engine}: accettato un container in più o Keycloak senza uscita')
    ok('Uscita', 'verso Internet solo Keycloak su Linux; con Docker Desktop, nelle due forme, anche Nginx ma nessun altro, con il limite dichiarato')


def lifetimes(bench):
    """La regola sulle durate, senza Keycloak."""
    def refused(*values):
        try:
            lifetime('prova', *values)
        except Failed:
            return True
        return False
    require(not any(refused(*values) for values in ((300, 300, 300), (1800, 1800, 1800), (1800, 1800, 1799), (1800, 1800, 1795))), 'durata giusta rifiutata')
    require(refused(1800, 1800, 1794) and refused(1800, 1800, 1801), 'tempo residuo troppo corto o oltre la durata accettato')
    require(refused(1800, 1799, 1799) and refused(1800, 1801, 1800) and refused(300, 299, 299), 'durata del token sbagliata accettata')
    ok('AC15-22', 'durata del token esatta; tempo residuo fino a 5 secondi in meno, mai di più')


CASES = [generation, permissions, sound, each_secret, every_public_value, malformed, first_start, certificates, broker, ports, commit, docker_off, all_together, versions, memory, networks, encoding, egress, lifetimes]


def main():
    for tool in ('git', 'openssl'):
        if not shutil.which(tool):
            sys.exit(f'{tool} non trovato')
    with tempfile.TemporaryDirectory() as temporary:
        try:
            bench = Bench(Path(temporary))
            for case in CASES:
                case(bench)
        except Failed as error:
            sys.exit(f'FALLITO: {error}')
    print(f'Gruppi di casi riusciti: {len(CASES)}.')


if __name__ == '__main__':
    main()
