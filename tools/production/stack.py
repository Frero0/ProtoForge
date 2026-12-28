#!/usr/bin/env python3
"""Prepara, controlla e accende lo stack production di ProtoForge (ADR-0011), allo stesso modo su Linux e Windows.

  segreti     crea i segreti interni che mancano, senza mostrarli e senza sostituire quelli esistenti
  controlla   elenca in una volta sola tutto ciò che impedisce l'avvio

Usa soltanto la libreria standard di Python, Git e Docker Compose. Non stampa mai il valore di un segreto.
"""
import argparse
import base64
import importlib.util
import json
import os
from pathlib import Path
import re
import secrets
import socket
import ssl
import stat
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parents[2]
PROJECT = 'protoforge-production'
FOLDER = ROOT / 'infra/production/secrets'
PORTS = {443: 'ingresso', 9443: 'console'}

# Nome del file sul PC e, nei container, sotto /run/secrets: è quello che i servizi leggono già.
RANDOM = ('POSTGRES_ADMIN_PASSWORD', 'PRODUCTION_DB_PASSWORD', 'INVENTORY_DB_PASSWORD', 'QUALITY_DB_PASSWORD', 'MAINTENANCE_DB_PASSWORD',
          'KEYCLOAK_DB_PASSWORD', 'RABBITMQ_ADMIN_PASSWORD', 'PRODUCTION_BROKER_PASSWORD', 'QUALITY_BROKER_PASSWORD',
          'MAINTENANCE_BROKER_PASSWORD', 'INVENTORY_CLIENT_SECRET')
# Identificativo del service account di Produzione: Keycloak e Magazzino lo conoscono dal primo avvio.
SUBJECT = 'INVENTORY_SERVICE_SUBJECT'
BROKER = {'production-service': 'PRODUCTION_BROKER_PASSWORD', 'quality-service': 'QUALITY_BROKER_PASSWORD',
          'maintenance-service': 'MAINTENANCE_BROKER_PASSWORD', 'broker-admin-local': 'RABBITMQ_ADMIN_PASSWORD'}
DEFINITIONS = 'RABBITMQ_DEFINITIONS'
CERTIFICATE, KEY = 'localhost.pem', 'localhost-key.pem'
# In una cartella propria, che i container ricevono intera: dopo la prima accensione il file può mancare.
ADMIN_FOLDER = 'primo-amministratore'
ADMIN = f'{ADMIN_FOLDER}/KEYCLOAK_ADMIN_PASSWORD'
SHORTEST = 12


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


rabbit = load('rabbitmq_definitions', 'tools/development/rabbitmq-definitions.py')


class Refused(Exception):
    """Un arresto spiegato alla persona: il testo non contiene mai un segreto."""


def command(*arguments, **options):
    """Esegue un comando e restituisce l'esito, anche se il programma non esiste."""
    try:
        return subprocess.run(arguments, capture_output=True, text=True, encoding='utf-8', errors='replace', **options)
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
            found.append(f'la porta {port} ({use}) è già occupata' + (f' dallo stack {owners[0]}: fermarlo' if owners else ' da un altro programma'))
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


def problems(folder, project, requested=None):
    """Tutto ciò che impedisce l'avvio, in una volta sola e senza valori."""
    found = docker_problems()
    # Senza dati è certamente la prima accensione. Con i dati decide lo stato reale di Keycloak, dopo l'avvio.
    first_start = not found and not has_data(project)
    return found + revision_problem(folder, project, requested) + secret_problems(folder, first_start) + port_problems(project)


def check(folder, project, requested=None):
    if found := problems(folder, project, requested):
        raise Refused('Lo stack non può partire:\n' + '\n'.join(f'- {item}' for item in found))
    print('Controllo riuscito: segreti, certificato, porte e Docker sono a posto.')


# -- comandi -----------------------------------------------------------------------------------------------------

def main(arguments=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('comando', choices=['segreti', 'controlla'])
    parser.add_argument('--progetto', default=PROJECT, help=f'nome dello stack, per prove e ripristini (predefinito: {PROJECT})')
    parser.add_argument('--segreti', type=Path, default=FOLDER, metavar='CARTELLA', help='cartella dei segreti (predefinita: infra/production/secrets)')
    parser.add_argument('--commit', help='commit completo delle immagini da usare; resta registrato per gli avvii successivi')
    options = parser.parse_args(arguments)
    if not re.fullmatch('[a-z0-9][a-z0-9_-]*', options.progetto):
        parser.error('il nome dello stack ammette lettere minuscole, cifre, - e _')
    folder = options.segreti.absolute()
    try:
        if options.comando == 'segreti':
            prepare(folder, options.progetto)
        else:
            check(folder, options.progetto, options.commit)
    except Refused as error:
        sys.exit(str(error))


if __name__ == '__main__':
    main()
