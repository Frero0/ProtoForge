#!/usr/bin/env python3
"""Prova tools/development/publish-images.py con un registro usa e getta, senza toccare quello vero.

Usa sei immagini minuscole create qui. Per accesso, permessi e risposte ambigue un piccolo server fa le veci del registro
e annota ogni richiesta: così si vede anche che, nel dubbio, nessuna immagine parte. Alla fine rimuove tutto.
"""
import hashlib
import http.server
import importlib.util
import io
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tarfile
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


def check(case, existing, what):
    before = case.digests()
    require({i for i in case.images if before[i]} == set(existing), f'{what}: preparazione errata')
    code, output = case.publish()
    after = case.digests()
    require(code == 0 and all(after.values()), f'{what}: pubblicazione non completa\n{output}')
    require(all(after[i] == before[i] for i in existing), f'{what}: un\'etichetta esistente è cambiata')
    for image in case.images:
        verb = 'Esisteva già, non modificata' if image in existing else 'Pubblicata'
        require(f'{verb}: {image}\n' in output and f'  {image} {after[image]}\n' in output, f'{what}: il log non descrive {image}')
    print(f'{what}: {6 - len(existing)} pubblicate, {len(existing)} intatte, sei impronte nel log: riuscito', flush=True)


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


def pretend(case, what, answers, protected=False, **credentials):
    Pretender.answers, Pretender.requests, Pretender.protected = answers, [], protected
    code, output = case.publish(**credentials)
    require(code and REFUSAL in output and 'Pubblicata' not in output, f'{what}: non rifiutato\n{output}')
    require(set(Pretender.requests) == {'GET'}, f'{what}: è partito un invio')
    require(Pretender.password not in output and Pretender.token not in output, f'{what}: credenziale nel log')
    print(f'{what}: il comando fallisce senza inviare nulla: riuscito', flush=True)


def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Pretender)
    try:
        docker('run', '-d', '--name', NAME, '-p', '127.0.0.1::5000', 'registry:3.1.5')
        port = docker('port', NAME, '5000/tcp').rsplit(':', 1)[1]
        for _ in range(60):
            try:
                urllib.request.urlopen(f'http://127.0.0.1:{port}/v2/', timeout=2).close()
                break
            except OSError:
                time.sleep(.25)

        check(Case(port), [], 'Nessuna etichetta presente')
        case = Case(port)
        partial = case.images[1:3]
        for image in partial:
            docker('push', image)
            # In locale la stessa etichetta indica ora un contenuto diverso: inviarla cambierebbe quella pubblicata.
            make(image)
        check(case, partial, 'Alcune presenti, con contenuto diverso da quello locale')
        for image in case.images:
            make(image)
        check(case, case.images, 'Tutte presenti, con contenuto diverso da quello locale')

        case = Case(port)
        wrong = {i: docker('image', 'inspect', '--format', '{{.Id}}', i) for i in case.images}
        make(case.images[0])
        code, output = case.publish(tested=wrong)
        require(code and REFUSAL in output and not any(case.digests().values()), 'immagine diversa da quella provata: non rifiutata')
        print('Immagine diversa da quella provata: il comando fallisce senza inviare nulla: riuscito')

        docker('stop', NAME)
        code, output = case.publish()
        require(code and REFUSAL in output and 'registro non raggiungibile' in output, f'registro spento: non rifiutato\n{output}')
        docker('start', NAME)
        # Alla riaccensione Docker può assegnare un'altra porta: si guarda direttamente nei dati del registro.
        stored = docker('exec', NAME, 'find', '/var/lib/registry', '-type', 'd', '-name', case.revision)
        require(not stored, 'registro spento: un\'etichetta è stata inviata')
        print('Registro non raggiungibile: il comando fallisce senza inviare nulla: riuscito', flush=True)

        threading.Thread(target=server.serve_forever, daemon=True).start()
        case = Case(server.server_port)
        good = dict(REGISTRY_USER=Pretender.user, REGISTRY_TOKEN=Pretender.password)
        pretend(case, 'Cinque assenti e una negata per permesso', {'quality': (403, b'{"errors":[{"code":"DENIED"}]}')})
        pretend(case, 'Cinque assenti e un errore del registro', {'keycloak': (500,)})
        pretend(case, 'Cinque assenti e un 404 che non viene da un registro', {'frontend': (404, b'<h1>Not Found</h1>')})
        pretend(case, 'Accesso richiesto senza credenziali', {}, True)
        pretend(case, 'Accesso richiesto con credenziali errate', {}, True, REGISTRY_USER='prova', REGISTRY_TOKEN='errata')

        manifest = b'{"schemaVersion":2}'
        Pretender.answers, Pretender.requests, Pretender.protected = {c: (200, manifest) for c in COMPONENTS}, [], True
        code, output = case.publish(**good)
        require(code == 0 and output.count(hashlib.sha256(manifest).hexdigest()) == 6 and set(Pretender.requests) == {'GET'}
                and Pretender.password not in output, f'accesso con token: non riuscito\n{output}')
        print('Accesso con token, tutte presenti: nessun invio, sei impronte nel log: riuscito')
    finally:
        server.server_close()
        subprocess.run(['docker', 'rm', '-f', '-v', NAME], capture_output=True)
        if created:
            # Prima i nomi, poi ciò che è rimasto senza nome.
            for group in (sorted(i for i in created if '/' in i), sorted(i for i in created if '/' not in i)):
                subprocess.run(['docker', 'rmi', '-f', *group], capture_output=True)


if __name__ == '__main__':
    main()
