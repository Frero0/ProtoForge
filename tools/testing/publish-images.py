#!/usr/bin/env python3
"""Prova tools/development/publish-images.py senza toccare il registro vero.

Usa sei immagini minuscole create qui. I casi con un invio usano un registro usa e getta; negli altri un piccolo server fa
le veci del registro e annota ogni richiesta: così si vede che, nel dubbio, nessuna immagine parte. Alla fine rimuove tutto.

Con Docker Desktop il motore sta in una macchina virtuale e non raggiunge un registro aperto solo su questo PC: i casi con
un invio non si eseguono e il riepilogo lo dice. --complete, usato dalla CI, considera un errore ogni caso non eseguito.
--simulate-desktop prova la scelta su Linux, con un comando docker che si dichiara Docker Desktop oppure un motore Linux.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import http.server
import importlib.util
import io
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'tools/development/publish-images.py'
spec = importlib.util.spec_from_file_location('publish_images', SCRIPT)
publisher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)
COMPONENTS = publisher.build.COMPONENTS

NAME = f'protoforge-tsk15-a-registro-{uuid.uuid4().hex[:8]}'
REFUSAL = 'Nulla è stato pubblicato.'
created = set()


def docker(*arguments, data=None):
    return subprocess.run(['docker', *arguments], input=data, check=True, capture_output=True).stdout.decode().strip()


def require(condition, message):
    if not condition:
        sys.exit(f'FALLITO: {message}')


def make(image):
    """Immagine con un solo file casuale, quindi diversa da ogni altra."""
    archive, content = io.BytesIO(), secrets.token_bytes(16)
    with tarfile.open(fileobj=archive, mode='w') as files:
        entry = tarfile.TarInfo('prova')
        entry.size = len(content)
        files.addfile(entry, io.BytesIO(content))
    # Anche l'identificativo: un'immagine sostituita resta senza nome.
    created.update((image, docker('import', '-', image, data=archive.getvalue())))


class Case:
    def __init__(self, port):
        self.registry, self.revision = f'127.0.0.1:{port}/prova', secrets.token_hex(20)
        self.images = [publisher.build.image(c, self.revision, self.registry) for c in COMPONENTS]
        for image in self.images:
            make(image)

    def publish(self, tested=None, **credentials):
        lines = tested or {i: docker('image', 'inspect', '--format', '{{.Id}}', i) for i in self.images}
        environment = {k: v for k, v in os.environ.items() if not k.startswith('REGISTRY_')}
        result = subprocess.run([sys.executable, str(SCRIPT), '--revision', self.revision, '--registry', self.registry], capture_output=True, text=True,
                                encoding='utf-8', input='\n'.join(f'{k} {v}' for k, v in lines.items()), env={**environment, **credentials, 'PYTHONIOENCODING': 'utf-8'})
        return result.returncode, result.stdout + result.stderr

    def digests(self):
        return {i: publisher.published(i) for i in self.images}


def check(case, existing):
    """Pubblica davvero: le etichette in `existing` devono restare com'erano, le altre comparire."""
    before = case.digests()
    require({i for i in case.images if before[i]} == set(existing), 'preparazione errata')
    code, output = case.publish()
    after = case.digests()
    require(code == 0 and all(after.values()), f'pubblicazione non completa\n{output}')
    require(all(after[i] == before[i] for i in existing), 'un\'etichetta esistente è cambiata')
    for image in case.images:
        verb = 'Esisteva già, non modificata' if image in existing else 'Pubblicata'
        require(f'{verb}: {image}\n' in output and f'  {image} {after[image]}\n' in output, f'il log non descrive {image}')


# -- casi con un invio: registro usa e getta ---------------------------------------------------------------------

def registry():
    """Porta del registro usa e getta, acceso alla prima richiesta."""
    if not subprocess.run(['docker', 'ps', '-q', '--filter', f'name={NAME}'], capture_output=True, check=True).stdout:
        docker('run', '-d', '--name', NAME, '-p', '127.0.0.1::5000', 'registry:3.1.5')
    port = docker('port', NAME, '5000/tcp').rsplit(':', 1)[1]
    for _ in range(60):
        try:
            urllib.request.urlopen(f'http://127.0.0.1:{port}/v2/', timeout=2).close()
            return port
        except OSError:
            time.sleep(.25)
    sys.exit('FALLITO: il registro usa e getta non risponde')


def send_first(images):
    """Invia le immagini e poi le sostituisce in locale: inviarle di nuovo cambierebbe l'etichetta pubblicata."""
    for image in images:
        docker('push', image)
        make(image)


def none_present():
    check(Case(registry()), [])


def some_present():
    case = Case(registry())
    send_first(case.images[1:3])
    check(case, case.images[1:3])


def all_present():
    case = Case(registry())
    send_first(case.images)
    check(case, case.images)


# -- casi senza invio: server che fa le veci del registro --------------------------------------------------------

class Pretender(http.server.BaseHTTPRequestHandler):
    """Registro finto: `answers` associa a ogni componente la risposta, `requests` conserva ciò che arriva."""
    answers, requests, protected = {}, [], False
    user, password, token = 'prova', secrets.token_hex(8), secrets.token_hex(8)

    def reply(self, status, body=b'', **headers):
        self.send_response(status)
        for key, value in {**headers, 'Content-Length': str(len(body))}.items():
            self.send_header(key.replace('_', '-'), value)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def do_GET(self):
        type(self).requests.append(self.command)
        if self.path.startswith('/token'):
            expected = 'Basic ' + publisher.base64.b64encode(f'{self.user}:{self.password}'.encode()).decode()
            good = self.headers['Authorization'] == expected and 'pull%2Cpush' in self.path
            return self.reply(200, json.dumps(dict(token=self.token)).encode()) if good else self.reply(403)
        if self.protected and self.headers['Authorization'] != f'Bearer {self.token}':
            return self.reply(401, WWW_Authenticate=f'Bearer realm="http://{self.headers["Host"]}/token",service="prova",scope="x"')
        component = next((c for c in COMPONENTS if f'/protoforge-{c}/' in self.path), None)
        return self.reply(*self.answers.get(component, (404, b'{"errors":[{"code":"MANIFEST_UNKNOWN"}]}')))

    do_HEAD = do_POST = do_PUT = do_PATCH = do_GET

    def log_message(self, *_):
        pass


def start_pretender(answers=None, protected=False):
    Pretender.answers, Pretender.requests, Pretender.protected = answers or {}, [], protected
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Pretender)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def refused(answers=None, protected=False, **credentials):
    def run():
        server = start_pretender(answers, protected)
        try:
            code, output = Case(server.server_port).publish(**credentials)
        finally:
            server.shutdown()
            server.server_close()
        require(code and REFUSAL in output and 'Pubblicata' not in output, f'non rifiutato\n{output}')
        require(set(Pretender.requests) == {'GET'}, 'è partito un invio')
        require(Pretender.password not in output and Pretender.token not in output, 'credenziale nel log')
    return run


def untouched(protected=False, **credentials):
    """Tutte presenti, con un contenuto che non è quello locale: si legge soltanto."""
    def run():
        manifest = b'{"schemaVersion":2}'
        server = start_pretender({c: (200, manifest) for c in COMPONENTS}, protected)
        try:
            code, output = Case(server.server_port).publish(**credentials)
        finally:
            server.shutdown()
            server.server_close()
        require(code == 0 and output.count('Esisteva già, non modificata') == 6 and output.count(hashlib.sha256(manifest).hexdigest()) == 6,
                f'pubblicazione non riconosciuta come completa\n{output}')
        require(set(Pretender.requests) == {'GET'}, 'è partito un invio')
        require(Pretender.password not in output and Pretender.token not in output, 'credenziale nel log')
    return run


def not_tested():
    server = start_pretender()
    try:
        case = Case(server.server_port)
        tested = {i: docker('image', 'inspect', '--format', '{{.Id}}', i) for i in case.images}
        make(case.images[0])
        code, output = case.publish(tested=tested)
    finally:
        server.shutdown()
        server.server_close()
    require(code and REFUSAL in output and not Pretender.requests, f'non rifiutata prima di contattare il registro\n{output}')


def unreachable():
    # La porta è occupata ma nessuno vi ascolta: ogni connessione è rifiutata.
    with socket.socket() as closed:
        closed.bind(('127.0.0.1', 0))
        code, output = Case(closed.getsockname()[1]).publish()
    require(code and REFUSAL in output and output.count('registro non raggiungibile') == 6 and 'Pubblicata' not in output, f'non rifiutato\n{output}')


GOOD = dict(REGISTRY_USER=Pretender.user, REGISTRY_TOKEN=Pretender.password)
# Descrizione, se richiede un invio vero, prova.
CASES = (
    ('Nessuna etichetta presente: sei pubblicate', True, none_present),
    ('Due presenti con contenuto diverso da quello locale: quattro pubblicate, due intatte', True, some_present),
    ('Tutte presenti nel registro usa e getta, con contenuto diverso da quello locale: nessuna cambia', True, all_present),
    ('Tutte presenti: nessun invio, sei impronte nel log', False, untouched()),
    ('Tutte presenti, accesso con token: nessun invio, sei impronte nel log', False, untouched(True, **GOOD)),
    ('Immagine diversa da quella provata: fallisce senza inviare nulla', False, not_tested),
    ('Registro non raggiungibile: fallisce senza inviare nulla', False, unreachable),
    ('Cinque assenti e una negata per permesso: fallisce senza inviare nulla', False, refused({'quality': (403, b'{"errors":[{"code":"DENIED"}]}')})),
    ('Cinque assenti e un errore del registro: fallisce senza inviare nulla', False, refused({'keycloak': (500,)})),
    ('Cinque assenti e un 404 che non viene da un registro: fallisce senza inviare nulla', False, refused({'frontend': (404, b'<h1>Not Found</h1>')})),
    ('Accesso richiesto senza credenziali: fallisce senza inviare nulla', False, refused(protected=True)),
    ('Accesso richiesto con credenziali errate: fallisce senza inviare nulla', False, refused(protected=True, REGISTRY_USER='prova', REGISTRY_TOKEN='errata')),
)
INCOMPLETE = 'FALLITO: qui ogni caso deve essere eseguito.'
DESKTOP = 'Ramo Docker Desktop: i casi con un invio non si eseguono.'
COMPLETE = 'Ramo completo: si eseguono tutti i casi.'
SKIPPED = 'non eseguito con Docker Desktop: si prova su Linux e in CI'


def run_cases(complete):
    # Lo dichiara il motore: conta dove gira lui, non il sistema da cui si lancia la prova. Dopo il nome può esserci una variante.
    declared = docker('info', '--format', '{{.OperatingSystem}}')
    desktop = declared.lower().startswith('docker desktop')
    print(f'Motore Docker: «{declared}». {DESKTOP if desktop else COMPLETE}', flush=True)
    done = 0
    try:
        for name, sends, case in CASES:
            if sends and desktop:
                print(f'{name}: {SKIPPED}', flush=True)
                continue
            try:
                case()
            except SystemExit as failure:
                sys.exit(f'{name}: {failure}')
            done += 1
            print(f'{name}: riuscito', flush=True)
    finally:
        subprocess.run(['docker', 'rm', '-f', '-v', NAME], capture_output=True)
        # Prima i nomi, poi ciò che è rimasto senza nome.
        for group in (sorted(i for i in created if '/' in i), sorted(i for i in created if '/' not in i)):
            if group:
                subprocess.run(['docker', 'rmi', '-f', *group], capture_output=True)
    missing = len(CASES) - done
    print(f'\nCasi riusciti: {done}. Non eseguiti: {missing}. ' + ('PROVA NON COMPLETA.' if missing else 'Prova completa.'), flush=True)
    if missing and complete:
        sys.exit(INCOMPLETE)


def simulate(declared, options, desktop):
    """Una prova con un comando docker che dichiara il motore indicato e annota come viene usato."""
    sending = [name for name, sends, _ in CASES if sends]
    skipped = len(sending) if desktop else 0
    expected = 1 if skipped and options else 0
    what = f'«{declared}» simulato{" con --complete" if options else ""}'
    with tempfile.TemporaryDirectory() as folder:
        calls, command = Path(folder, 'calls'), Path(folder, 'docker')
        command.write_text(f'#!/bin/sh\necho "$1" >> "{calls}"\nif [ "$1" = info ]; then echo "{declared}"; else exec "{shutil.which("docker")}" "$@"; fi\n')
        command.chmod(0o755)
        environment = {**os.environ, 'PATH': f'{folder}{os.pathsep}{os.environ["PATH"]}', 'PYTHONIOENCODING': 'utf-8'}
        result = subprocess.run([sys.executable, __file__, *options], env=environment, capture_output=True, text=True, encoding='utf-8')
        used = set(calls.read_text().split())
    output = f'\n{result.stdout}{result.stderr}'
    require(result.returncode == expected, f'{what}: uscita {result.returncode}{output}')
    require(result.stdout.startswith(f'Motore Docker: «{declared}». {DESKTOP if desktop else COMPLETE}\n'), f'{what}: ramo non dichiarato{output}')
    require(result.stdout.count(SKIPPED) == skipped and all((f'{name}: {SKIPPED}\n' in result.stdout) == desktop for name in sending),
            f'{what}: casi non eseguiti diversi da quelli attesi{output}')
    require(f'Casi riusciti: {len(CASES) - skipped}. Non eseguiti: {skipped}. {"PROVA NON COMPLETA." if skipped else "Prova completa."}' in result.stdout,
            f'{what}: riepilogo errato{output}')
    # Con --complete deve fallire per i casi mancanti, non per un altro errore.
    require(result.stderr.strip() == (INCOMPLETE if expected else ''), f'{what}: motivo dell\'uscita inatteso{output}')
    require('info' in used and used & {'push', 'run'} == (set() if desktop else {'push', 'run'}), f'{what}: comandi inattesi {sorted(used)}')
    return (f'{what}: {len(CASES) - skipped} casi riusciti, {skipped} non eseguiti, '
            f'{"nessun invio, nessun registro acceso" if desktop else "invii eseguiti"}, uscita {result.returncode}: riuscito')


def simulate_engines():
    # La seconda è la dichiarazione letta sul PC Windows di Davide; l'ultima è un motore Linux, dove si deve eseguire tutto.
    runs = [('Docker Desktop', [], True), ('Docker Desktop', ['--complete'], True),
            ('Docker Desktop (containerized)', [], True), ('Docker Desktop (containerized)', ['--complete'], True),
            ('docker desktop', [], True), ('Ubuntu 26.04.1 LTS', ['--complete'], False)]
    with ThreadPoolExecutor(3) as pool:
        for line in pool.map(lambda run: simulate(*run), runs):
            print(line, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--complete', action='store_true', help='fallisce se anche un solo caso non viene eseguito')
    mode.add_argument('--simulate-desktop', action='store_true', help='prova la scelta fra i due rami; solo su Linux')
    arguments = parser.parse_args()
    if arguments.simulate_desktop:
        simulate_engines()
    else:
        run_cases(arguments.complete)


if __name__ == '__main__':
    main()
