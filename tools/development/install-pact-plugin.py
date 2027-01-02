#!/usr/bin/env python3
"""Installa il plugin protobuf/gRPC di Pact, usato soltanto dai test di contratto di Produzione e Qualità.

Versione e impronte sono fisse: un file diverso da quello atteso viene rifiutato prima di essere aperto. Il plugin va in
.protoforge/pact-plugins, dentro la cartella dell'utente: non servono privilegi e altri programmi non lo vedono.
"""
import gzip
import hashlib
import os
from pathlib import Path
import platform
import shutil
import sys
import tempfile
import urllib.error
import urllib.request

# La stessa versione è richiesta da PactPlugin.java, nei test dei due servizi.
VERSION = '0.8.1'
RELEASE = f'https://github.com/pact-foundation/pact-protobuf-plugin/releases/download/v-{VERSION}/'
FOLDER = Path.home() / '.protoforge/pact-plugins' / f'protobuf-{VERSION}'
MANIFEST = ('pact-plugin.json', 'ef99f043a98942018046800e7a3f1d344365bcddd406200b26130a3fb4ad91c4')
# Per sistema: file del rilascio con la sua impronta, poi il programma che contiene con la propria.
PROGRAMS = {
    ('Linux', 'x86_64'): (
        'pact-protobuf-plugin-linux-x86_64.gz', 'd0fc6b3d99b17995ed5bf024f03f51790f332741c7acf745b97619dd4ee43fe0',
        'pact-protobuf-plugin', '4b0cd47130254d7cb8d9ad080918eca2f5d5cd38c234e285145e8ba56c5efe6d'),
    ('Windows', 'AMD64'): (
        'pact-protobuf-plugin-windows-x86_64.exe.gz', '9fb1b3ada938a88b932491df00015dd6f0ec1bd2ff9d6519e640020032da5cc2',
        'pact-protobuf-plugin.exe', 'a0cfa364d9db8405433fabf0369be0bf46b91dd4134a6ca54f524e9e260ead6e'),
}


def check(name, content, expected):
    found = hashlib.sha256(content).hexdigest()
    if found != expected:
        sys.exit(f'Impronta diversa da quella attesa per {name}: niente è stato installato.\n  attesa  {expected}\n  trovata {found}')
    print(f'  {name}: SHA-256 {found}')
    return content


def download(name, expected):
    try:
        with urllib.request.urlopen(RELEASE + name, timeout=60) as response:
            return check(name, response.read(), expected)
    except (urllib.error.URLError, TimeoutError) as error:
        sys.exit(f'Scaricamento non riuscito: {RELEASE + name}\n  {error}')


def installed(program, expected):
    files = ((FOLDER / MANIFEST[0], MANIFEST[1]), (FOLDER / program, expected))
    return all(path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == digest for path, digest in files)


def main():
    system = platform.system(), platform.machine()
    if system not in PROGRAMS:
        sys.exit(f'Sistema non previsto: {" ".join(system)}. Sono previsti Linux e Windows x86_64.')
    archive, archive_digest, program, program_digest = PROGRAMS[system]
    if installed(program, program_digest):
        print(f'Plugin {VERSION} già installato e integro in {FOLDER}')
        return
    print(f'Plugin protobuf/gRPC di Pact {VERSION}, da {RELEASE}')
    manifest = download(*MANIFEST)
    content = check(program, gzip.decompress(download(archive, archive_digest)), program_digest)
    # Prima una cartella provvisoria: un'interruzione non lascia un'installazione a metà.
    FOLDER.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=FOLDER.parent) as temporary:
        ready = Path(temporary) / FOLDER.name
        ready.mkdir()
        (ready / MANIFEST[0]).write_bytes(manifest)
        (ready / program).write_bytes(content)
        (ready / program).chmod(0o755)
        shutil.rmtree(FOLDER, ignore_errors=True)
        os.replace(ready, FOLDER)
    print(f'Installato in {FOLDER}')


if __name__ == '__main__':
    main()
