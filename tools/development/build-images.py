#!/usr/bin/env python3
"""Costruisce in locale le sei immagini production dal commit corrente, etichettate con quel commit.

Rifiuta un albero con modifiche: l'etichetta indicherebbe un codice diverso. Prima compila i quattro JAR e il
frontend, uno alla volta. Con --compiled usa i file già presenti, come fa la CI con quelli provati. Non pubblica nulla.
"""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SERVICES = ('production', 'inventory', 'quality', 'maintenance')
COMPONENTS = (*SERVICES, 'frontend', 'keycloak')
DIST = ROOT / 'frontend/dist'


def jar(service):
    return ROOT / f'backend/services/{service}/target/{service}-0.0.1-SNAPSHOT.jar'


def image(component, revision, registry='ghcr.io/frero0'):
    return f'{registry}/protoforge-{component}:{revision}'


def tree_digest(folder):
    """Impronta di una cartella: percorsi e contenuti, in ordine, su qualunque sistema."""
    total = hashlib.sha256()
    for path in sorted(p.relative_to(folder).as_posix() for p in folder.rglob('*') if p.is_file()):
        total.update(f'{hashlib.sha256((folder / path).read_bytes()).hexdigest()}  {path}\n'.encode())
    return total.hexdigest()


def digest(component):
    """Impronta di ciò che entra nell'immagine, None per Keycloak, che non ha file nostri."""
    if component in SERVICES:
        return hashlib.sha256(jar(component).read_bytes()).hexdigest()
    return tree_digest(DIST) if component == 'frontend' else None


def git(*arguments):
    return subprocess.run(['git', *arguments], cwd=ROOT, check=True, capture_output=True, text=True).stdout.strip()


def clean_revision():
    changes = git('status', '--porcelain')
    if changes:
        sys.exit(f'Ci sono modifiche non registrate in un commit: le immagini non si costruiscono.\n{changes}')
    return git('rev-parse', 'HEAD')


def compile_all():
    npm = shutil.which('npm')
    if not npm:
        sys.exit('npm non trovato: attivare Node come indicato in docs/development.md.')
    for service in SERVICES:
        folder = ROOT / 'backend/services' / service
        wrapper = folder / ('mvnw.cmd' if os.name == 'nt' else 'mvnw')
        run([str(wrapper), '-B', '-q', '-DskipTests', 'clean', 'package'], folder)
    run([npm, 'ci', '--no-audit', '--no-fund'], ROOT / 'frontend')
    run([npm, 'run', 'build'], ROOT / 'frontend')


def run(command, folder=ROOT, **options):
    print('>', folder.relative_to(ROOT).as_posix(), Path(command[0]).name, *command[1:], flush=True)
    if subprocess.run(command, cwd=folder, **options).returncode:
        sys.exit('Comando non riuscito: costruzione interrotta.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiled', action='store_true', help='usa JAR e frontend già compilati')
    parser.add_argument('--digest', choices=[*SERVICES, 'frontend'], help="stampa solo l'impronta di un file compilato")
    arguments = parser.parse_args()
    if arguments.digest:
        print(digest(arguments.digest))
        return
    revision = clean_revision()
    if not arguments.compiled:
        compile_all()
        clean_revision()
    missing = [str(p.relative_to(ROOT)) for p in (*map(jar, SERVICES), DIST / 'index.html') if not p.is_file()]
    if missing:
        sys.exit('Mancano file compilati: ' + ', '.join(missing))
    # Un'immagine per etichetta, senza attestazioni aggiunte: la stessa cosa con ogni versione di docker build.
    environment = {**os.environ, 'BUILDX_NO_DEFAULT_ATTESTATIONS': '1'}
    for component in COMPONENTS:
        run(['docker', 'build', '--file', f'infra/images/{component}/Dockerfile', '--build-arg', f'REVISION={revision}',
             '--tag', image(component, revision), '.'], env=environment)
    print(f'\nCostruite sei immagini dal commit {revision}:')
    for component in COMPONENTS:
        print(' ', image(component, revision))


if __name__ == '__main__':
    main()
