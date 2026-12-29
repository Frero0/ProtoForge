#!/usr/bin/env python3
"""Prepara, controlla e accende lo stack production di ProtoForge (ADR-0011), allo stesso modo su Linux e Windows.

  segreti     crea i segreti interni che mancano, senza mostrarli e senza sostituire quelli esistenti
  controlla   elenca in una volta sola tutto ciò che impedisce l'avvio
  avvia       controlla, accende tutto e termina quando ogni container è sano; si può ripetere
  stato       mostra commit e stato di ogni container
  scorte      carica le scorte iniziali della dimostrazione, una volta sola, con lo stack acceso
  ferma       ferma i container; dati, utenti e ruoli restano
  backup      copia i cinque database in una cartella privata; lo stack si ferma per circa un minuto e riparte da solo
  ripristina  crea uno stack nuovo da una copia; non tocca mai uno stack esistente

Usa soltanto la libreria standard di Python, Git e Docker Compose. Non stampa mai il valore di un segreto.
"""
import argparse
import base64
from datetime import datetime, timezone
import hashlib
import importlib.util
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
import stat
import subprocess
import sys
import time
import urllib.error
import uuid

ROOT = Path(__file__).resolve().parents[2]
PROJECT = 'protoforge-production'
FOLDER = ROOT / 'infra/production/secrets'
PORTS = {443: 'ingresso', 9443: 'console'}
CONSOLE = 'https://localhost:9443/identity'
FIRST_ADMIN = 'primo-amministratore'
SECONDS = 300
# Nel backup, attesa perché gli eventi già partiti arrivino a destinazione.
ARRIVAL = 15
MEMORY, MEMINFO = 4 << 30, Path('/proc/meminfo')
# Primi due numeri delle reti interne dello stack: si cambiano se il PC usa già lo stesso intervallo.
NETWORK = '10.213'

# Nome del file sul PC e, nei container, sotto /run/secrets: è quello che i servizi leggono già.
RANDOM = ('POSTGRES_ADMIN_PASSWORD', 'PRODUCTION_DB_PASSWORD', 'INVENTORY_DB_PASSWORD', 'QUALITY_DB_PASSWORD', 'MAINTENANCE_DB_PASSWORD',
          'KEYCLOAK_DB_PASSWORD', 'RABBITMQ_ADMIN_PASSWORD', 'PRODUCTION_BROKER_PASSWORD', 'QUALITY_BROKER_PASSWORD',
          'MAINTENANCE_BROKER_PASSWORD', 'INVENTORY_CLIENT_SECRET')
# Identificativo del service account di Produzione: Keycloak e Magazzino lo conoscono dal primo avvio.
SUBJECT = 'INVENTORY_SERVICE_SUBJECT'
BROKER = {'production-service': 'PRODUCTION_BROKER_PASSWORD', 'quality-service': 'QUALITY_BROKER_PASSWORD',
          'maintenance-service': 'MAINTENANCE_BROKER_PASSWORD', 'broker-admin-local': 'RABBITMQ_ADMIN_PASSWORD'}
DEFINITIONS = 'RABBITMQ_DEFINITIONS'
PROVIDERS = 'identity-providers.env'
CERTIFICATE, KEY = 'localhost.pem', 'localhost-key.pem'
# In una cartella propria, che i container ricevono intera: dopo la prima accensione il file può mancare.
ADMIN_FOLDER = 'primo-amministratore'
ADMIN = f'{ADMIN_FOLDER}/KEYCLOAK_ADMIN_PASSWORD'
SHORTEST = 12

# Copie: private quanto i segreti, perché contengono email, segreti dei provider e chiavi di firma.
BACKUPS = ROOT / 'infra/production/backups'
DATABASES = ('production', 'inventory', 'quality', 'maintenance', 'keycloak')
OUTBOXES = ('production', 'quality', 'maintenance')
MANIFEST, FORMAT, PARTIAL = 'copia.json', 1, '.incompleta'
# Gli unici segreti scritti anche dentro i database: il ripristino funziona solo con gli stessi. Gli altri si possono cambiare.
SAVED = ('INVENTORY_CLIENT_SECRET', SUBJECT)


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


rabbit = load('rabbitmq_definitions', 'tools/development/rabbitmq-definitions.py')
provisioning = load('provision_quality', 'tools/development/provision-quality.py')


class Refused(Exception):
    """Un arresto spiegato alla persona: il testo non contiene mai un segreto."""


def command(*arguments, **options):
    """Esegue un comando e restituisce l'esito, anche se il programma non esiste."""
    if 'stderr' not in options:
        options['capture_output'] = True
    try:
        return subprocess.run(arguments, text=True, encoding='utf-8', errors='replace', **options)
    except OSError as error:
        return subprocess.CompletedProcess(arguments, 127, '', str(error))


# -- segreti -----------------------------------------------------------------------------------------------------

def write_new(path, text):
    """Crea il file; se esiste già lo lascia com'è. Leggibile da tutti, dentro una cartella che lo è solo dal proprietario."""
    try:
        descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
    except FileExistsError:
        return False
    with os.fdopen(descriptor, 'w', encoding='utf-8', newline='\n') as file:
        file.write(text)
    path.chmod(0o644)
    return True


def ignored_by_git(folder):
    """Dentro la repository la cartella deve essere ignorata; fuori, Git non la vede."""
    if not folder.resolve().is_relative_to(ROOT):
        return True
    return command('git', '-C', str(ROOT), 'check-ignore', '-q', '--no-index', str(folder.resolve() / 'prova')).returncode == 0


def expected_definitions(folder):
    """Definizioni del broker con gli hash dei segreti generati e un sale casuale per utente."""
    topology = json.loads(rabbit.CONTRACT.read_text(encoding='utf-8'))['x-topology']
    return rabbit.definitions(topology, lambda user: rabbit.salted(value_of(folder / BROKER[user]), secrets.token_bytes(4)))


def value_of(path):
    # Senza conversioni: un a capo di Windows arriva qui solo dal file scritto a mano.
    return path.read_bytes().decode('utf-8').removesuffix('\n').removesuffix('\r')


def prepare(folder, project):
    if not ignored_by_git(folder):
        raise Refused(f'La cartella {folder} è nella repository e Git non la ignora: nessun segreto creato.')
    lost = [name for name in (*RANDOM, SUBJECT) if not (folder / name).exists()]
    if lost and has_data(project):
        raise Refused(f'Lo stack {project} ha già dei dati, che si aprono solo con i segreti originali. Nessun segreto creato.\n'
                      f'Rimettere dalla propria copia in {folder}: {", ".join(lost)}.')
    folder.mkdir(parents=True, exist_ok=True)
    (folder / ADMIN_FOLDER).mkdir(exist_ok=True)
    if os.name == 'posix':
        folder.chmod(0o700)
        (folder / ADMIN_FOLDER).chmod(0o755)
    created = [name for name in RANDOM if write_new(folder / name, secrets.token_urlsafe(32) + '\n')]
    created += [SUBJECT] if write_new(folder / SUBJECT, f'{uuid.uuid4()}\n') else []
    print('Creati: ' + ', '.join(created) if created else 'Segreti interni già presenti: nessuno sostituito.')
    # Le definizioni derivano dai segreti: si riscrivono solo se non corrispondono più a loro o al contratto.
    unusable = [name for name in BROKER.values() if secret_problem(folder / name)]
    if unusable:
        print(f'{DEFINITIONS}: non scritto, da correggere prima {", ".join(unusable)}.')
    elif problem := definitions_problem(folder):
        path = folder / DEFINITIONS
        path.unlink(missing_ok=True)
        write_new(path, json.dumps(expected_definitions(folder), indent=2) + '\n')
        print(f'{DEFINITIONS}: scritto ({problem}).')
    if os.name == 'posix':
        # mkcert e gli editor possono creare file che gli utenti dei container non leggono: la cartella resta comunque chiusa.
        for path in (folder / CERTIFICATE, folder / KEY, folder / ADMIN):
            if path.is_file():
                path.chmod(0o644)
    # Facoltativo e letto solo dallo script dei provider, non dai container.
    providers = folder / PROVIDERS
    empty = '# Google e GitHub, facoltativi: per ciascuno servono entrambi i valori oppure nessuno.\n'
    empty += ''.join(f'{prefix}_CLIENT_{name}=\n' for prefix in ('GOOGLE', 'GITHUB') for name in ('ID', 'SECRET'))
    if write_new(providers, empty) and os.name == 'posix':
        providers.chmod(0o600)
    missing = [name for name in (CERTIFICATE, KEY) if not (folder / name).is_file()]
    if missing:
        print(f'Da creare con mkcert in {folder}: {", ".join(missing)}.')
    if not (folder / ADMIN).is_file():
        print(f'Da scrivere con un editor, per la prima accensione: {folder / ADMIN}.')


# -- controllo ---------------------------------------------------------------------------------------------------

public_text = None


def is_public(value):
    """Vero se il valore compare in un file della repository, qualunque esso sia: chiunque può leggerlo lì."""
    global public_text
    if public_text is None:
        listed = command('git', '-C', str(ROOT), 'ls-files', '-z')
        if listed.returncode:
            raise Refused('Git non disponibile: non si può escludere che un segreto sia un valore pubblico della repository.')
        files = (ROOT / name for name in listed.stdout.split('\0') if name)
        public_text = b'\0'.join(path.read_bytes() for path in files if path.is_file())
    return value.encode() in public_text


def secret_problem(path, identifier=False, by_hand=False):
    """Che cosa non va nel file di un segreto, oppure None. Solo a chi lo scrive a mano si concede l'a capo di Windows."""
    try:
        text = path.read_bytes().decode('utf-8')
    except FileNotFoundError:
        return 'manca'
    except (OSError, UnicodeDecodeError):
        return 'non è leggibile come testo'
    value = text.removesuffix('\n').removesuffix('\r')
    if not value.strip():
        return 'è vuoto'
    if is_public(value):
        return 'è un valore pubblico della repository'
    if '\r' in text and not by_hand or re.search(r'[^!-~]|[$\\]', value):
        return 'deve stare su una sola riga, senza spazi, lettere accentate, $ o \\'
    if identifier and not re.fullmatch(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}', value):
        return 'non è un identificativo UUID'
    if len(value) < SHORTEST:
        return f'è troppo corto: servono almeno {SHORTEST} caratteri'
    return unreadable(path)


def unreadable(path):
    """Compose monta i file con i permessi che hanno: gli utenti non root dei container devono poterli leggere."""
    if os.name == 'posix' and not path.stat().st_mode & stat.S_IROTH:
        return 'non è leggibile dagli utenti dei container: ripetere il comando segreti'
    return None


def definitions_problem(folder):
    """Topologia, permessi e utenti uguali al contratto e hash calcolati dai segreti presenti."""
    path = folder / DEFINITIONS
    try:
        found = json.loads(path.read_text(encoding='utf-8'))
        hashes = {user['name']: user['password_hash'] for user in found['users']}
        for user, name in BROKER.items():
            salt = base64.b64decode(hashes[user], validate=True)[:4]
            if rabbit.salted(value_of(folder / name), salt) != hashes[user]:
                return f'non corrisponde a {name}'
        topology = json.loads(rabbit.CONTRACT.read_text(encoding='utf-8'))['x-topology']
        if found != rabbit.definitions(topology, hashes.get):
            return 'è diverso dal contratto degli eventi'
    except FileNotFoundError:
        return 'manca'
    except (OSError, ValueError, KeyError, TypeError):
        return 'non è valido'
    return unreadable(path)


def certificate_problems(folder):
    certificate, key = folder / CERTIFICATE, folder / KEY
    found = [f'{path.name} manca: crearlo con mkcert' for path in (certificate, key) if not path.is_file()]
    if found:
        return found
    server = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    try:
        # Una chiave protetta da password chiederebbe di scriverla: qui equivale a una chiave non utilizzabile.
        server.load_cert_chain(certificate, key, password=lambda: b'')
    except ssl.SSLError as error:
        if error.reason == 'KEY_VALUES_MISMATCH':
            return [f'{KEY} non è la chiave di {CERTIFICATE}: ricrearli insieme con mkcert']
        return [f'{CERTIFICATE} o {KEY} non sono in un formato valido: ricrearli con mkcert']
    except OSError:
        return [f'{CERTIFICATE} o {KEY} non sono leggibili']
    found = [f'{path.name} {problem}' for path in (certificate, key) if (problem := unreadable(path))]
    # Il certificato vale come autorità di sé stesso: si controllano date e nome, non chi lo ha firmato.
    client = ssl.create_default_context(cadata=certificate.read_text(encoding='ascii', errors='ignore'))
    client.verify_flags = ssl.VERIFY_X509_PARTIAL_CHAIN
    try:
        handshake(client, server)
    except ssl.SSLCertVerificationError as error:
        reasons = {9: 'non è ancora valido: controllare la data del PC', 10: 'è scaduto: ricrearlo con mkcert',
                   62: 'non vale per localhost: ricrearlo con mkcert'}
        found.append(f'{CERTIFICATE} ' + reasons.get(error.verify_code, f'non è utilizzabile ({error.verify_message})'))
    return found


def handshake(client, server):
    """Apre in memoria, senza rete, la connessione che farebbe un browser verso https://localhost."""
    to_server, to_client = ssl.MemoryBIO(), ssl.MemoryBIO()
    ends = [client.wrap_bio(to_client, to_server, server_hostname='localhost'), server.wrap_bio(to_server, to_client, server_side=True)]
    while ends:
        for end in list(ends):
            try:
                end.do_handshake()
                ends.remove(end)
            except ssl.SSLWantReadError:
                pass


def folder_problems(folder):
    if not folder.is_dir():
        return [f'la cartella {folder} manca: eseguire il comando segreti']
    found = [] if ignored_by_git(folder) else [f'la cartella {folder} non è ignorata da Git']
    if os.name == 'posix' and folder.stat().st_mode & 0o077:
        found.append(f'la cartella {folder} è accessibile ad altri utenti del PC: ripetere il comando segreti')
    return found


def secret_problems(folder, first_start):
    found = folder_problems(folder)
    if not folder.is_dir():
        return found
    named = [(name, secret_problem(folder / name)) for name in RANDOM]
    named.append((SUBJECT, secret_problem(folder / SUBJECT, identifier=True)))
    # Senza password utilizzabili il file che ne deriva non si può giudicare: basta l'errore di partenza.
    broken = {name for name, problem in named if problem}
    if not broken & set(BROKER.values()):
        named.append((DEFINITIONS, definitions_problem(folder)))
    if first_start or (folder / ADMIN).is_file():
        named.append((ADMIN, secret_problem(folder / ADMIN, by_hand=True)))
    found += [f'{name} {problem}' for name, problem in named if problem]
    return found + certificate_problems(folder)


def port_problems(project):
    """Porte già usate da altri. Il container di questo stesso stack non conta: ripetere l'avvio è normale."""
    found = []
    for port, use in PORTS.items():
        with socket.socket() as probe:
            probe.settimeout(2)
            if probe.connect_ex(('127.0.0.1', port)):
                continue
        owners = command('docker', 'ps', '--filter', f'publish={port}', '--format', '{{.Label "com.docker.compose.project"}}').stdout.split()
        if owners != [project]:
            found.append(f'la porta {port} ({use}) è già occupata' + (f' dallo stack {owners[0]}: fermarlo, con il comando ferma se è uno stack di questo programma'
                                                                       if owners else ' da un altro programma'))
    return found


def docker_problems():
    if command('docker', 'compose', 'version').returncode:
        return ['Docker Compose non è disponibile']
    return ['Docker non risponde: avviarlo'] if command('docker', 'info').returncode else []


def has_data(project):
    return bool(command('docker', 'volume', 'ls', '-q', '--filter', f'name=^{project}_postgres-data$').stdout.strip())


def revision_file(folder, project):
    return folder / f'{project}.commit'


def revision_problem(folder, project, requested):
    if requested is None and not revision_file(folder, project).is_file():
        return ['il commit delle immagini non è indicato: aggiungere --commit con il commit completo']
    value = requested or value_of(revision_file(folder, project))
    return [] if re.fullmatch('[0-9a-f]{40}', value) else ['il commit delle immagini non è un commit completo di 40 cifre esadecimali']


def problems(folder, project, requested=None, restoring=False):
    """Tutto ciò che impedisce l'avvio, in una volta sola e senza valori."""
    found = docker_problems()
    # Senza dati è certamente la prima accensione. Con i dati decide lo stato reale di Keycloak, dopo l'avvio. Una copia
    # porta con sé i propri amministratori.
    first_start = not found and not has_data(project) and not restoring
    return found + revision_problem(folder, project, requested) + secret_problems(folder, first_start) + port_problems(project)


def memory_notice():
    """Avviso sulla memoria, oppure None. Non impedisce l'avvio: è la persona a sapere che cosa può chiudere."""
    system, _, total = command('docker', 'info', '--format', '{{.OperatingSystem}}|{{.MemTotal}}').stdout.strip().partition('|')
    try:
        if system.lower().startswith('docker desktop'):
            # I container stanno in una macchina virtuale: conta la memoria assegnata a lei, non quella del PC.
            what, found, remedy = 'assegnata a Docker Desktop', int(total), 'aumentarla nelle impostazioni di Docker Desktop o di WSL'
        else:
            lines = dict(line.split(':', 1) for line in MEMINFO.read_text().splitlines())
            what, found, remedy = 'disponibile', int(lines['MemAvailable'].split()[0]) << 10, 'chiudere i programmi che non servono'
    except (OSError, ValueError, KeyError):
        return 'Memoria disponibile: non leggibile su questo sistema. Lo stack ne richiede circa 4 GiB.'
    if found >= MEMORY:
        return None
    return f'Attenzione, memoria {what}: {found / (1 << 30):.1f} GiB. Lo stack ne richiede circa 4: {remedy}. L\'avvio prosegue.'


def check(folder, project, requested=None):
    if found := problems(folder, project, requested):
        raise Refused('Lo stack non può partire:\n' + '\n'.join(f'- {item}' for item in found))
    print('Controllo riuscito: segreti, certificato, porte e Docker sono a posto.')


# -- stack -------------------------------------------------------------------------------------------------------

class Stack:
    """I container di un progetto Compose. Ogni comando riceve commit, cartella dei segreti e reti da qui."""
    def __init__(self, folder, project, revision=None, network=None):
        self.folder, self.project, self.network, self.moving = folder, project, network, False
        recorded = revision_file(folder, project)
        self.revision = revision or (value_of(recorded) if recorded.is_file() else None)

    def compose(self, *arguments, **options):
        environment = dict(os.environ, PROTOFORGE_REVISION=self.revision or 'non-registrato', PROTOFORGE_SECRETS=self.folder.as_posix(),
                           PROTOFORGE_SUBNET=self.subnet())
        return command('docker', 'compose', '-p', self.project, '-f', str(ROOT / 'infra/production/compose.yaml'), *arguments, env=environment, **options)

    def subnet(self):
        """Prefisso delle reti: quello che lo stack ha già, altrimenti il primo che nessun'altra rete di Docker usa. Se la persona
        ne chiede un altro, l'avvio ricrea reti e container conservando i dati."""
        if not hasattr(self, 'prefix'):
            names = command('docker', 'network', 'ls', '-q').stdout.split()
            networks = json.loads(command('docker', 'network', 'inspect', *names).stdout or '[]')
            used = [(ipaddress.ip_network(entry['Subnet']), (network.get('Labels') or {}).get('com.docker.compose.project'))
                    for network in networks for entry in network['IPAM'].get('Config') or [] if entry.get('Subnet')]
            free = (f'{self.network or NETWORK}.{n}' for n in range(256))
            mine = next((str(subnet).rsplit('.', 1)[0] for subnet, project in used if project == self.project and subnet.version == 4), None)
            if mine and self.network and not mine.startswith(self.network + '.'):
                mine, self.moving = None, True
            self.prefix = mine or next(p for p in free if not any(s.version == 4 and s.overlaps(ipaddress.ip_network(p + '.0/24')) for s, _ in used))
        return self.prefix

    def stream(self, what, database, arguments, **streams):
        """Un comando di PostgreSQL che legge o scrive un file del PC, senza passare dalla memoria e senza conversioni."""
        result = self.compose('exec', '-T', 'postgres', *arguments, stderr=subprocess.PIPE, **{'stdin': subprocess.DEVNULL, 'stdout': subprocess.DEVNULL, **streams})
        if result.returncode:
            raise Refused(f'{what} del database {database} non riuscita:\n' + self.redacted(result.stderr or '').strip()[-600:])

    def halt(self, *services):
        if self.compose('stop', *services).returncode:
            raise Refused(f'Arresto non riuscito: {", ".join(services)}.')

    def image(self, service):
        return command('docker', 'inspect', '--format', '{{.Config.Image}}', f'{self.project}-{service}-1').stdout.strip()

    def containers(self):
        lines = self.compose('ps', '--all', '--format', 'json').stdout.splitlines()
        return sorted((json.loads(line) for line in lines if line.startswith('{')), key=lambda container: container['Service'])

    def up(self, what, *services):
        print(f'{what}…', flush=True)
        result = self.compose('up', '-d', '--wait', '--wait-timeout', str(SECONDS), *services)
        if result.returncode:
            raise Refused(self.diagnosis(result.stderr))

    def diagnosis(self, error):
        """Chi non è partito e perché, senza segreti: prima chi si è fermato o non è sano, poi chi lo stava aspettando."""
        lines, waiting = [], []
        for container in self.containers():
            name, state, health = container['Service'], container['State'], container.get('Health')
            if state == 'created':
                waiting.append(name)
            elif state != 'running' or health != 'healthy':
                reason = ('si ferma e riparte di continuo' if state == 'restarting' else f'si è fermato con codice {container["ExitCode"]}' if state in ('exited', 'dead')
                          else 'è acceso ma non risponde al controllo di salute')
                lines.append(f'- {name} {reason}. Ultime righe del suo log (docker logs {container["Name"]}):')
                log = command('docker', 'logs', '--tail', '200', container['Name'])
                # Senza le righe che elencano solo i passaggi interni di Java: nasconderebbero la causa.
                useful = [line for line in self.redacted(log.stdout + log.stderr).splitlines() if line.strip() and not line.startswith(('\tat ', '\t...'))]
                lines += [f'    {line[:300]}' for line in useful[-12:]]
        if waiting:
            lines.append('- non ancora avviati, in attesa degli altri: ' + ', '.join(waiting))
        return 'Lo stack non è partito.\n' + '\n'.join(lines or [self.redacted(error).strip()[-600:]])

    def redacted(self, text):
        for name in (*RANDOM, SUBJECT, ADMIN):
            if (self.folder / name).is_file() and (value := value_of(self.folder / name)):
                text = text.replace(value, '***')
        return text

    def query(self, database, text):
        return self.compose('exec', '-T', 'postgres', 'psql', '-U', 'postgres_admin', '-d', database, '-tAc', text)

    def read(self, database, text):
        found = self.query(database, text)
        if found.returncode:
            raise Refused(f'Lettura del database {database} non riuscita:\n' + self.redacted(found.stderr).strip()[-600:])
        return found.stdout.strip()

    def not_healthy(self):
        found = {container['Service']: container.get('Health') == 'healthy' for container in self.containers()}
        return [name for name in sorted(self.compose('config', '--services').stdout.split()) if not found.get(name)]

    def pending(self):
        """Eventi non ancora arrivati a chi li aspetta: il broker non fa parte della copia, quindi andrebbero persi."""
        found = []
        for database in OUTBOXES:
            if count := int(self.read(database, 'SELECT count(*) FROM outbox_events WHERE published_at IS NULL')):
                found.append(f'{database}: {count} eventi da pubblicare')
        queues = self.compose('exec', '-T', 'rabbitmq', 'rabbitmqctl', '-q', '--no-table-headers', 'list_queues', 'name', 'messages')
        rows = [line.split('\t') for line in queues.stdout.splitlines() if '\t' in line]
        if queues.returncode or not rows:
            return found + ['le code di RabbitMQ non si possono leggere']
        for name, count in sorted(rows):
            if int(count):
                found.append(f'coda {name}: {count} messaggi' + (', scartati da chi li ha ricevuti: vanno esaminati' if name.endswith('.dlq') else ' in attesa'))
        return found

    def contents(self, database):
        """Per ogni tabella numero di righe e impronta del contenuto, più il punto raggiunto dai contatori: servono al confronto."""
        rows = self.read(database, CONTENTS).splitlines()
        return {name: [int(count), digest] for name, count, digest in (row.split('|') for row in rows)}

    def has_stock(self):
        # Il servizio scrive tutte le scorte in una sola transazione: o ci sono tutte o nessuna.
        return self.query('inventory', 'SELECT EXISTS (SELECT 1 FROM material_stock)').stdout.strip() == 't'

    def prepare_databases(self):
        self.up('Database', 'postgres')
        created = self.compose('exec', '-T', 'postgres', 'bash', '/opt/protoforge/databases.sh')
        if created.returncode:
            raise Refused('Preparazione dei database non riuscita:\n' + self.redacted(created.stderr).strip()[-600:])

    def pull(self):
        if self.compose('pull', '--quiet', '--policy', 'missing').returncode:
            raise Refused(f'Immagini del commit {self.revision} non trovate, né sul PC né nel registro: controllare il commit e la rete.')

    def ensure_first_admin(self):
        """Keycloak crea il primo amministratore solo insieme a master: senza la password, master nascerebbe senza nessuno
        che lo amministri e una password aggiunta dopo sarebbe ignorata. Si guarda quindi il database prima di accenderlo."""
        found = self.query('keycloak', "SELECT count(u.id) FROM realm r LEFT JOIN user_entity u ON u.realm_id = r.id WHERE r.name = 'master' GROUP BY r.id")
        users = int(found.stdout) if found.returncode == 0 and found.stdout.strip() else None
        if users:
            return
        if not (self.folder / ADMIN).is_file():
            raise Refused(f'La prima accensione non è stata completata: serve ancora la password del primo amministratore.\n'
                          f'Scriverla in {self.folder / ADMIN} e ripetere il comando.')
        if users == 0:
            # Prima accensione interrotta fra la creazione di master e quella dell'amministratore.
            self.compose('stop', 'keycloak')
            if self.compose('run', '--rm', '--no-deps', '-T', 'keycloak', 'crea-primo-amministratore').returncode:
                raise Refused('Creazione del primo amministratore non riuscita: ripetere il comando.')
            print('Primo amministratore: creato completando la prima accensione interrotta.')

    # Console: il realm master deve usare la porta della console e non inviare HSTS (ADR-0011 §3 e §4).

    def console_missing(self):
        """Ciò che manca nello stato reale di master, letto senza credenziali dalla rete interna, prima dei filtri di Nginx."""
        answer = self.compose('exec', '-T', 'nginx', 'wget', '-S', '-O', '-', '--header', 'X-Forwarded-Proto: https',
                              'http://keycloak:8080/identity/realms/master/.well-known/openid-configuration')
        try:
            issuer = json.loads(answer.stdout)['issuer']
        except (ValueError, KeyError):
            raise Refused('Keycloak non risponde sul realm master: ripetere il comando.') from None
        found = [] if issuer == f'{CONSOLE}/realms/master' else ['indirizzo della console']
        return found + (['HSTS da togliere'] if 'strict-transport-security' in answer.stderr.lower() else [])

    def configure_console(self, authority):
        missing = self.console_missing()
        if not missing:
            print('Console: configurazione di master già presente.')
            return
        if not (self.folder / ADMIN).is_file():
            raise Refused(f'La console non è ancora configurata ({", ".join(missing)}) e la password del primo amministratore non c\'è.\n'
                          f'Rimettere in {self.folder / ADMIN} quella usata alla prima accensione e ripetere il comando.')
        realm = provisioning.Realm(f'{CONSOLE}/realms/master', FIRST_ADMIN, value_of(self.folder / ADMIN), trusted(authority))
        try:
            current = realm.call('GET', '')
            # Una sola richiesta: o ci sono entrambe le impostazioni o nessuna.
            realm.call('PUT', '', dict(current, attributes=dict(current.get('attributes', {}), frontendUrl=CONSOLE),
                                       browserSecurityHeaders=dict(current['browserSecurityHeaders'], strictTransportSecurity='')))
        except urllib.error.HTTPError as error:
            raise Refused(f'Keycloak ha rifiutato il primo amministratore (HTTP {error.code}): in {self.folder / ADMIN} '
                          'serve la password usata alla prima accensione.') from None
        except urllib.error.URLError as error:
            raise Refused(untrusted(error)) from None
        if left := self.console_missing():
            raise Refused(f'La configurazione della console non risulta applicata: {", ".join(left)}.')
        print('Console: configurazione di master applicata.')


def trusted(authority):
    """Le autorità riconosciute dal PC, compresa quella di mkcert, più quella indicata. Il controllo non si disattiva mai."""
    context = ssl.create_default_context()
    if authority:
        try:
            context.load_verify_locations(authority)
        except (OSError, ssl.SSLError):
            raise Refused(f'{authority} non è un certificato di autorità leggibile.') from None
    return context


def untrusted(error):
    if isinstance(error.reason, ssl.SSLCertVerificationError):
        return ('Il certificato di https://localhost:9443 non è riconosciuto da Python '
                f'({error.reason.verify_message}). Eseguire «mkcert -install», oppure indicare rootCA.pem con --autorita.')
    return 'La console non risponde su https://localhost:9443: ripetere il comando.'


def restoring_file(folder, project):
    """Esiste finché un ripristino non è completo. Solo allora lo stack con quel nome si può eliminare e rifare."""
    return folder / f'{project}.ripristino'


def complete_only(folder, project):
    if restoring_file(folder, project).exists():
        raise Refused(f'Lo stack {project} viene da un ripristino non completato: ripetere il comando ripristina.')


def start(folder, project, requested, authority, network):
    complete_only(folder, project)
    check(folder, project, requested)
    trusted(authority)
    stack = Stack(folder, project, requested, network)
    if not any(container['State'] == 'running' for container in stack.containers()) and (notice := memory_notice()):
        print(notice, flush=True)
    print(f'Immagini del commit {stack.revision}…', flush=True)
    stack.pull()
    if stack.moving:
        # Una rete in uso non si può cambiare. I volumi, e quindi i dati, restano.
        print(f'Reti da spostare su {network}: container e reti si ricreano, i dati restano.', flush=True)
        if stack.compose('down').returncode:
            raise Refused('Eliminazione delle reti precedenti non riuscita: controllare Docker e ripetere.')
    # Registrato solo quando le immagini ci sono: da qui in poi il commit non va più indicato.
    revision_file(folder, project).write_text(stack.revision + '\n', encoding='utf-8', newline='\n')
    stack.prepare_databases()
    stack.ensure_first_admin()
    stack.up('Broker, Keycloak, servizi e ingresso')
    stack.configure_console(authority)
    print('Stack acceso: ogni container è sano.\nApplicazione: https://localhost\nConsole: https://localhost:9443')


def status(folder, project):
    stack = Stack(folder, project)
    found = stack.containers()
    if not found:
        raise Refused(f'Lo stack {project} non esiste: si crea con il comando avvia.')
    print(f'Stack {project}, immagini del commit {stack.revision or "non registrato"}')
    for container in found:
        details = json.loads(command('docker', 'inspect', container['Name']).stdout)[0]
        notes = [f'riavvii automatici: {details["RestartCount"]}'] if details['RestartCount'] else []
        notes += ['memoria esaurita'] if details['State']['OOMKilled'] else []
        words = {'healthy': 'sano', 'unhealthy': 'non sano', 'starting': 'in avvio'}
        state = words.get(container.get('Health'), 'acceso') if container['State'] == 'running' else 'fermo' if container['State'] == 'exited' else container['State']
        print(f'  {container["Service"]:<12}{state}' + (f' ({", ".join(notes)})' if notes else ''))


ALREADY = 'Magazzino contiene già dei dati: le scorte iniziali si caricano una volta sola. Nulla è stato modificato.'


def load_stock(folder, project):
    complete_only(folder, project)
    stack = Stack(folder, project)
    if not any(c['Service'] == 'inventory' and c.get('Health') == 'healthy' for c in stack.containers()):
        raise Refused(f'Magazzino non è acceso: avviare prima lo stack {project}.')
    if stack.has_stock():
        raise Refused(ALREADY)
    # Un secondo container di Magazzino, che nessuno raggiunge: carica le scorte con le regole del servizio, poi si elimina.
    name = f'{project}-scorte'
    command('docker', 'rm', '-f', name)
    try:
        if (result := stack.compose('run', '-d', '--no-deps', '--name', name, '-e', 'INVENTORY_DEMO_LOAD=true', 'inventory')).returncode:
            raise Refused('Caricamento non riuscito:\n' + stack.redacted(result.stderr).strip()[-600:])
        deadline = time.monotonic() + SECONDS
        while not stack.has_stock():
            if command('docker', 'inspect', '--format', '{{.State.Running}}', name).stdout.strip() != 'true' and not stack.has_stock():
                log = command('docker', 'logs', '--tail', '40', name)
                raise Refused(ALREADY if 'database non vuoto' in log.stdout + log.stderr
                              else 'Caricamento non riuscito:\n' + stack.redacted(log.stdout + log.stderr).strip()[-1200:])
            if time.monotonic() > deadline:
                raise Refused('Caricamento non terminato in tempo: controllare lo stato e ripetere.')
            time.sleep(1)
    finally:
        command('docker', 'rm', '-f', name)
    print('Scorte iniziali caricate.')


def stop(folder, project):
    stack = Stack(folder, project)
    if not stack.containers():
        raise Refused(f'Lo stack {project} non esiste.')
    if stack.compose('stop').returncode:
        raise Refused('Arresto non riuscito: controllare Docker e ripetere.')
    print('Stack fermo. Dati, utenti e ruoli restano: si riaccende con il comando avvia.')


# -- backup e ripristino -------------------------------------------------------------------------------------------

# Una riga per tabella, «nome|righe|impronta», e una per contatore. L'ordine delle righe non conta.
CONTENTS = '''
SELECT name || '|' || (xpath('/table/row/rows/text()', found))[1]::text || '|' || (xpath('/table/row/digest/text()', found))[1]::text
FROM (SELECT c.oid::regclass::text AS name, query_to_xml(format(
        'SELECT count(*) AS rows, md5(coalesce(string_agg(md5(whole_row::text), %L ORDER BY md5(whole_row::text)), %L)) AS digest FROM %s whole_row',
        '', '', c.oid::regclass), false, false, '') AS found
      FROM pg_class c WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace) tables
UNION ALL
SELECT 'contatore ' || sequencename || '|1|' || coalesce(last_value::text, 'mai usato') FROM pg_sequences
ORDER BY 1
'''


def digest_of(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def own_digest(manifest):
    """Impronta del riepilogo stesso, per accorgersi se è stato rovinato o ritoccato."""
    return hashlib.sha256(json.dumps({k: v for k, v in manifest.items() if k != 'impronta'}, sort_keys=True).encode()).hexdigest()


def marks(folder, salt):
    """Impronte dei segreti necessari al ripristino: permettono di riconoscerli, non di ricavarli."""
    return {name: hashlib.sha256(f'{salt}:{name}:{value_of(folder / name)}'.encode()).hexdigest() for name in SAVED if (folder / name).is_file()}


def private_folder(path):
    path.mkdir(parents=True, exist_ok=True)
    if os.name == 'posix':
        path.chmod(0o700)


def interruptible():
    """Una richiesta di chiusura vale come Ctrl+C: il programma riporta prima le cose a posto."""
    def stop_now(*_):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, stop_now)


def back_up(folder, project, destination):
    complete_only(folder, project)
    stack = Stack(folder, project)
    if not stack.containers():
        raise Refused(f'Lo stack {project} non esiste.')
    if not ignored_by_git(destination):
        raise Refused(f'La cartella {destination} è nella repository e Git non la ignora: la copia contiene dati riservati. Nulla è stato modificato.')
    down = [f'{name} non è acceso e sano' for name in stack.not_healthy()]
    if reasons := down if {'postgres non è acceso e sano', 'rabbitmq non è acceso e sano'} & set(down) else down + stack.pending():
        raise Refused('Backup non eseguito, nulla è stato modificato:\n' + '\n'.join(f'- {reason}' for reason in reasons))
    interruptible()
    private_folder(destination)
    created = datetime.now(timezone.utc)
    final = destination / f'{project}-{created:%Y%m%d-%H%M%S}'
    partial = final.with_name(final.name + PARTIAL)
    partial.mkdir(mode=0o700)
    print('La copia conterrà email, segreti dei provider e chiavi di firma: resta su questo PC, non si invia e non si allega.', flush=True)
    failure = None
    try:
        copy_databases(stack, partial, created)
        partial.rename(final)
    except BaseException as error:
        failure = error
        shutil.rmtree(partial, ignore_errors=True)
    # Qualunque cosa sia successa, lo stack torna acceso com'era.
    try:
        stack.up('Riaccensione', '--no-recreate')
    except Refused as error:
        outcome = 'Nessuna copia creata' if failure else f'Copia completata in {final}'
        raise Refused(f'{outcome}, ma lo stack non è ripartito: usare il comando avvia.\n{error}') from failure
    if isinstance(failure, KeyboardInterrupt):
        raise Refused('Backup interrotto: nessuna copia creata, stack di nuovo acceso.')
    if failure:
        raise failure
    print(f'Copia completata: {final}\nStack di nuovo acceso.')


def copy_databases(stack, partial, created):
    print('Arresto dei servizi…', flush=True)
    # Prima l'ingresso: senza richieste nuove gli eventi già partiti hanno qualche secondo per arrivare.
    stack.halt('nginx')
    deadline = time.monotonic() + ARRIVAL
    while stack.pending() and time.monotonic() < deadline:
        time.sleep(1)
    stack.halt('production', 'quality', 'maintenance', 'inventory', 'keycloak')
    if reasons := stack.pending():
        raise Refused('Backup non eseguito, sono arrivati eventi durante l\'arresto: ripetere il comando.\n' + '\n'.join(f'- {reason}' for reason in reasons))
    files = {}
    for database in DATABASES:
        print(f'Copia di {database}…', flush=True)
        path = partial / f'{database}.dump'
        with path.open('xb') as file:
            stack.stream('Copia', database, ('pg_dump', '-U', 'postgres_admin', '--format=custom', database), stdout=file)
        with path.open('rb') as file:
            stack.stream('Rilettura della copia', database, ('pg_restore', '--file=/dev/null'), stdin=file)
        files[path.name] = digest_of(path)
    salt = secrets.token_hex(16)
    images = {name: stack.image(name).rsplit(':', 1)[1] for name in ('postgres', 'rabbitmq')}
    manifest = dict(formato=FORMAT, creata=created.isoformat(timespec='seconds'), stack=stack.project, commit=stack.revision,
                    versioni=dict(postgresql=images['postgres'], rabbitmq=images['rabbitmq'],
                                  keycloak=stack.read('keycloak', 'SELECT version FROM migration_model ORDER BY update_time DESC LIMIT 1')),
                    file=files, contenuto={database: stack.contents(database) for database in DATABASES}, sale=salt, segreti=marks(stack.folder, salt))
    # Per ultimo: una cartella senza riepilogo non è una copia.
    with (partial / MANIFEST).open('x', encoding='utf-8', newline='\n') as file:
        json.dump(dict(manifest, impronta=own_digest(manifest)), file, indent=1)
    if os.name == 'posix':
        for path in partial.iterdir():
            path.chmod(0o600)


def read_copy(copy):
    """Il riepilogo di una copia integra. Si guarda tutto prima di creare qualcosa."""
    if copy.name.endswith(PARTIAL):
        raise Refused(f'{copy} è una copia interrotta a metà: non si può ripristinare.')
    try:
        manifest = json.loads((copy / MANIFEST).read_text(encoding='utf-8'))
        sound = manifest['impronta'] == own_digest(manifest)
        files, form = manifest['file'], manifest['formato']
    except (OSError, ValueError, KeyError, TypeError):
        raise Refused(f'{copy} non è una copia completa: {MANIFEST} manca o non è leggibile.') from None
    if form != FORMAT:
        raise Refused(f'La copia usa il formato {form}, questo programma il {FORMAT}: usare la versione del programma del commit {manifest.get("commit")}.')
    found = [] if sound else [f'{MANIFEST} è stato modificato']
    for name in (f'{database}.dump' for database in DATABASES):
        if not (copy / name).is_file():
            found.append(f'{name} manca')
        elif digest_of(copy / name) != files.get(name):
            found.append(f'{name} è stato modificato o è rovinato')
    if found:
        raise Refused('La copia non è integra, nulla è stato creato:\n' + '\n'.join(f'- {item}' for item in found))
    return manifest


def exists(project):
    """Vero se Docker conosce già container, volumi o reti con questo nome di stack."""
    label = f'label=com.docker.compose.project={project}'
    return any(command('docker', *kind, '-q', '--filter', label).stdout.strip() for kind in (('ps', '--all'), ('volume', 'ls'), ('network', 'ls')))


def restore(folder, project, copy, requested, authority, network):
    if copy is None:
        raise Refused('Indicare la copia da ripristinare con --copia CARTELLA.')
    manifest = read_copy(copy)
    trusted(authority)
    commit, marker = manifest['commit'], restoring_file(folder, project)
    found = problems(folder, project, commit, restoring=True)
    if exists(project) and not marker.exists():
        found.append(f'lo stack {project} esiste già e non si sovrascrive: indicare un nome nuovo con --progetto')
    if requested not in (None, commit):
        found.append(f'la copia si ripristina con le sue immagini, commit {commit}: togliere --commit e aggiornare dopo con avvia')
    present = marks(folder, manifest['sale'])
    found += [f'{name} non è quello dello stack copiato: usare la cartella dei segreti di allora' for name in SAVED
              if name in present and present[name] != manifest['segreti'].get(name)]
    stack = Stack(folder, project, commit, network)
    current = json.loads(stack.compose('config', '--format', 'json').stdout or '{}').get('services', {}).get('postgres', {}).get('image', ':').rsplit(':', 1)[1]
    then = manifest['versioni']['postgresql']
    if current and not same_or_newer(current, then):
        found.append(f'la copia viene da PostgreSQL {then}, qui c\'è {current}: usare i file del commit {commit}')
    if found:
        raise Refused('Il ripristino non può partire, nulla è stato creato:\n' + '\n'.join(f'- {item}' for item in found))
    if notice := memory_notice():
        print(notice, flush=True)
    print(f'Copia di {manifest["stack"]} del {manifest["creata"]}, integra. Immagini del commit {commit}…', flush=True)
    stack.pull()
    interruptible()
    if marker.exists():
        print('Il ripristino precedente non era completo: lo stack a metà si elimina e si ricomincia.', flush=True)
        if stack.compose('down', '--volumes').returncode:
            raise Refused('Eliminazione dello stack a metà non riuscita: controllare Docker e ripetere.')
    marker.write_text(f'{copy.name}\n', encoding='utf-8', newline='\n')
    revision_file(folder, project).write_text(commit + '\n', encoding='utf-8', newline='\n')
    try:
        fill(stack, copy, manifest)
        stack.up('Broker, Keycloak, servizi e ingresso')
        stack.configure_console(authority)
    except BaseException as error:
        stack.compose('stop')
        reason = 'interrotto' if isinstance(error, KeyboardInterrupt) else f'non riuscito.\n{error}' if isinstance(error, Refused) else None
        if reason is None:
            raise
        raise Refused(f'Ripristino {reason}\nLo stack {project} non è completo: ripetere lo stesso comando. Gli altri stack non sono stati toccati.') from None
    marker.unlink()
    print(f'Ripristino completato: stack {project} acceso e sano.\nPer tornare allo stack precedente: fermare questo con ferma, poi usare avvia con il nome dell\'altro.')


def same_or_newer(current, then):
    """PostgreSQL legge le proprie copie con la stessa versione principale, uguale o più recente."""
    now, before = ([int(part) for part in re.findall(r'\d+', version)] for version in (current, then))
    return now[:1] == before[:1] and now >= before


def fill(stack, copy, manifest):
    stack.prepare_databases()
    for database in DATABASES:
        print(f'Ripristino di {database}…', flush=True)
        with (copy / f'{database}.dump').open('rb') as file:
            stack.stream('Ripristino', database, ('pg_restore', '-U', 'postgres_admin', '--exit-on-error', '--single-transaction', '--dbname', database), stdin=file)
        # Prima di accendere i servizi, che cominciano subito a scrivere.
        now, then = stack.contents(database), manifest['contenuto'][database]
        if different := sorted(name for name in now.keys() | then.keys() if now.get(name) != then.get(name)):
            raise Refused(f'Il database {database} non è uguale alla copia: {", ".join(different[:8])}.')
    print('Contenuto dei cinque database uguale alla copia.', flush=True)


def private_network(prefix):
    try:
        return ipaddress.ip_network(f'{prefix}.0.0/16') and any(
            ipaddress.ip_network(f'{prefix}.0.0/16').subnet_of(ipaddress.ip_network(range_)) for range_ in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'))
    except ValueError:
        return False


# -- comandi -----------------------------------------------------------------------------------------------------

def main(arguments=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('comando', choices=['segreti', 'controlla', 'avvia', 'stato', 'scorte', 'ferma', 'backup', 'ripristina'])
    parser.add_argument('--progetto', default=PROJECT, help=f'nome dello stack, per prove e ripristini (predefinito: {PROJECT})')
    parser.add_argument('--segreti', type=Path, default=FOLDER, metavar='CARTELLA', help='cartella dei segreti (predefinita: infra/production/secrets)')
    parser.add_argument('--commit', help='commit completo delle immagini da usare; resta registrato per gli avvii successivi')
    parser.add_argument('--autorita', type=Path, metavar='FILE', help='certificato dell\'autorità locale, se il PC non la riconosce già')
    parser.add_argument('--destinazione', type=Path, default=BACKUPS, metavar='CARTELLA', help='per backup: dove creare la copia (predefinita: infra/production/backups)')
    parser.add_argument('--copia', type=Path, metavar='CARTELLA', help='per ripristina: la cartella creata da backup')
    parser.add_argument('--rete', metavar='N.N', help=f'per avvia e ripristina: primi due numeri delle reti interne, se il PC usa già {NETWORK} (esempio: 10.99)')
    options = parser.parse_args(arguments)
    if options.rete and not private_network(options.rete):
        parser.error('--rete richiede i primi due numeri di una rete privata, per esempio 10.99')
    if not re.fullmatch('[a-z0-9][a-z0-9_-]*', options.progetto):
        parser.error('il nome dello stack ammette lettere minuscole, cifre, - e _')
    folder = options.segreti.absolute()
    try:
        match options.comando:
            case 'segreti':
                prepare(folder, options.progetto)
            case 'controlla':
                check(folder, options.progetto, options.commit)
            case 'avvia':
                start(folder, options.progetto, options.commit, options.autorita, options.rete)
            case 'stato':
                status(folder, options.progetto)
            case 'scorte':
                load_stock(folder, options.progetto)
            case 'ferma':
                stop(folder, options.progetto)
            case 'backup':
                back_up(folder, options.progetto, options.destinazione.absolute())
            case 'ripristina':
                restore(folder, options.progetto, options.copia and options.copia.absolute(), options.commit, options.autorita, options.rete)
    except Refused as error:
        sys.exit(str(error))
    except KeyboardInterrupt:
        sys.exit('Interrotto: ripetere il comando per completare.')


if __name__ == '__main__':
    main()
