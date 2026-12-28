#!/usr/bin/env python3
"""Pubblica le sei immagini di un commit senza mai sovrascrivere un'etichetta. Lo usa il job publish della CI.

Riceve sullo standard input una riga per immagine, «nome identificativo», e controlla che quelle presenti in Docker siano
proprio quelle. Poi chiede al registro quali etichette esistono: solo se tutte le sei risposte sono certe invia quelle
mancanti. Alla fine scrive l'impronta di ognuna. Un run interrotto si completa ripetendo il comando.
Le credenziali si leggono da REGISTRY_USER e REGISTRY_TOKEN; per l'invio serve anche docker login.
"""
import argparse
import base64
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('build_images', ROOT / 'tools/development/build-images.py')
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)

MANIFESTS = ', '.join(f'application/vnd.{t}+json' for t in ('oci.image.index.v1', 'oci.image.manifest.v1',
                                                          'docker.distribution.manifest.list.v2', 'docker.distribution.manifest.v2'))


class Uncertain(Exception):
    """Il registro non ha detto con certezza se l'etichetta esiste."""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None


def request(url, headers):
    try:
        with urllib.request.build_opener(NoRedirect()).open(urllib.request.Request(url, headers=headers), timeout=20) as response:
            return response.status, response.headers, response.read()
    except urllib.error.HTTPError as error:
        with error:
            return error.code, error.headers, error.read()
    except (OSError, urllib.error.URLError) as error:
        raise Uncertain(f'registro non raggiungibile ({getattr(error, "reason", error)})') from None


def access(host, challenge, repository):
    """Token temporaneo del registro, con gli stessi permessi che Docker chiede per inviare."""
    fields = dict(re.findall(r'(\w+)="([^"]*)"', challenge))
    realm = urllib.parse.urlparse(fields.get('realm', ''))
    user, token = os.environ.get('REGISTRY_USER'), os.environ.get('REGISTRY_TOKEN')
    # Le credenziali vanno soltanto allo stesso registro.
    if not challenge.startswith('Bearer ') or realm.netloc != host or not (user and token):
        raise Uncertain('accesso richiesto e credenziali assenti o non utilizzabili')
    query = urllib.parse.urlencode(dict(service=fields.get('service', ''), scope=f'repository:{repository}:pull,push'))
    basic = base64.b64encode(f'{user}:{token}'.encode()).decode()
    status, _, body = request(f'{realm.geturl()}?{query}', {'Authorization': f'Basic {basic}'})
    if status != 200:
        raise Uncertain(f'accesso rifiutato, risposta {status}')
    try:
        return json.loads(body)['token']
    except (ValueError, KeyError, TypeError):
        raise Uncertain('risposta di accesso non riconosciuta') from None


def published(image):
    """Impronta dell'etichetta nel registro, None se il registro dice che non esiste."""
    address, tag = image.rsplit(':', 1)
    host, repository = address.split('/', 1)
    scheme = 'http' if host.split(':')[0] in ('localhost', '127.0.0.1') else 'https'
    url, headers = f'{scheme}://{host}/v2/{repository}/manifests/{tag}', {'Accept': MANIFESTS}
    status, answer, body = request(url, headers)
    if status == 401:
        token = access(host, answer.get('WWW-Authenticate', ''), repository)
        status, answer, body = request(url, {**headers, 'Authorization': f'Bearer {token}'})
    if status == 200:
        digest = 'sha256:' + build.hashlib.sha256(body).hexdigest()
        if answer.get('Docker-Content-Digest', digest) != digest:
            raise Uncertain('impronta dichiarata diversa dal contenuto')
        return digest
    if status == 404:
        try:
            codes = {error['code'] for error in json.loads(body)['errors']}
        except (ValueError, KeyError, TypeError):
            codes = set()
        # Un 404 qualunque, per esempio di un altro server, non dice che l'etichetta manca.
        if codes and codes <= {'MANIFEST_UNKNOWN', 'NAME_UNKNOWN'}:
            return None
    raise Uncertain(f'risposta {status} inattesa')


def ask(images):
    found, doubts = {}, []
    for image in images:
        try:
            found[image] = published(image)
        except Uncertain as doubt:
            doubts.append(f'{image}: {doubt}')
    return found, doubts


def docker(*arguments):
    return subprocess.run(['docker', *arguments], capture_output=True, text=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--revision', required=True, help='commit completo, cioè l\'etichetta delle sei immagini')
    parser.add_argument('--registry', default='ghcr.io/frero0', help='registro e proprietario; diverso solo nelle prove')
    arguments = parser.parse_args()
    if not re.fullmatch('[0-9a-f]{40}', arguments.revision):
        sys.exit('Serve il commit completo. Nulla è stato pubblicato.')
    images = [build.image(component, arguments.revision, arguments.registry) for component in build.COMPONENTS]
    tested = dict(line.split() for line in sys.stdin.read().splitlines() if line.strip())
    if sorted(tested) != sorted(images):
        sys.exit('Le immagini ricevute non sono le sei attese. Nulla è stato pubblicato.')
    for image in images:
        if docker('image', 'inspect', '--format', '{{.Id}}', image).stdout.strip() != tested[image]:
            sys.exit(f'{image} non è quella provata. Nulla è stato pubblicato.')

    before, doubts = ask(images)
    if doubts:
        sys.exit('Non è certo quali etichette esistano. Nulla è stato pubblicato.\n  ' + '\n  '.join(doubts))
    for image in images:
        if before[image]:
            print(f'Esisteva già, non modificata: {image}', flush=True)
            continue
        sent = docker('push', image)
        if sent.returncode:
            sys.exit(f'Invio non riuscito: {image}\n{sent.stderr.strip()[-600:]}\nRipetere il comando completa le mancanti.')
        print(f'Pubblicata: {image}', flush=True)

    after, doubts = ask(images)
    missing = [image for image in images if image in after and not after[image]]
    changed = [image for image in images if before[image] and after.get(image) and after[image] != before[image]]
    # L'immagine appena inviata deve essere quella che ora il registro restituisce.
    foreign = [image for image in images if not before[image] and after.get(image)
               and after[image] not in docker('image', 'inspect', '--format', '{{json .RepoDigests}}', image).stdout]
    if doubts or missing or changed or foreign:
        sys.exit('Controllo finale non riuscito:\n  ' + '\n  '.join(doubts + [f'assente: {i}' for i in missing]
                 + [f'impronta cambiata: {i}' for i in changed] + [f'contenuto diverso da quello inviato: {i}' for i in foreign]))
    print('\nImpronte nel registro:')
    for image in images:
        print(f'  {image} {after[image]}')


if __name__ == '__main__':
    main()
