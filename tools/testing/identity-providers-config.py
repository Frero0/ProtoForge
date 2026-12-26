#!/usr/bin/env python3
"""Prova di provision-identity-providers.py con Keycloak vero e credenziali finte.

Le credenziali stanno in file temporanei fuori dalla repository. Nessuna richiesta raggiunge
Google o GitHub: si controlla soltanto l'indirizzo verso cui Keycloak manderebbe il browser.
"""
import importlib.util
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('identity_access', ROOT / 'tools/testing/identity-access.py')
access = importlib.util.module_from_spec(spec)
spec.loader.exec_module(access)
Failed, require, ok = access.Failed, access.require, access.ok

SCRIPT = ROOT / 'tools/development/provision-identity-providers.py'
EXAMPLE = ROOT / 'infra/.env.identity-providers.example'
AUTHORIZE = {'google': 'https://accounts.google.com/', 'github': 'https://github.com/login/oauth/authorize'}
INSTANCES = '/identity-provider/instances'
issued = []  # segreti finti: non devono comparire in alcuna uscita o riga di comando


def fake(alias):
    issued.append('segreto-finto-' + secrets.token_hex(16))
    return f'{access.FAKE}{alias}-{secrets.token_hex(4)}', issued[-1]


def content(google=('', ''), github=('', '')):
    return ''.join(f'{prefix}_CLIENT_{name}={value}\n' for prefix, pair in (('GOOGLE', google), ('GITHUB', github))
                   for name, value in zip(('ID', 'SECRET'), pair))


def command_lines():
    """Argomenti di tutti i processi leggibili; solo Linux li espone in /proc."""
    for entry in Path('/proc').glob('[0-9]*/cmdline'):
        try:
            yield entry.read_bytes().decode(errors='replace')
        except OSError:
            continue


def provision(lab, text=None, path=None, issuer=None, admin_password=None):
    """Esegue lo script come farebbe una persona e controlla che non mostri segreti."""
    with tempfile.TemporaryDirectory() as folder:
        require(not Path(folder).resolve().is_relative_to(ROOT), 'cartella temporanea dentro la repository')
        if path is None:
            path = Path(folder) / 'provider.env'
            path.write_bytes(text if isinstance(text, bytes) else text.encode())
        env = dict(os.environ, KEYCLOAK_ADMIN_PASSWORD=admin_password) if admin_password else None
        process = subprocess.Popen([sys.executable, str(SCRIPT), '--issuer', issuer or lab.issuer, '--config', str(path)],
                                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env)
        samples = 0
        while process.poll() is None:
            lines = list(command_lines())
            samples += any(str(path) in line for line in lines)
            require(not any(secret in line for secret in issued for line in lines), 'segreto fra gli argomenti di un processo')
        output = process.stdout.read().decode(errors='replace')
    require(samples or not Path('/proc').exists(), 'argomenti dello script mai osservati')
    require(not any(secret in output for secret in issued), 'l\'uscita dello script contiene un segreto')
    require('Traceback' not in output, 'lo script termina con un errore non gestito')
    return process.returncode, output


def installed(lab):
    return {p['alias']: p for p in lab.realm.call('GET', INSTANCES)}


def accepted(lab, text, expected):
    code, _ = provision(lab, text)
    require(code == 0, f'lo script termina con {code}')
    found = installed(lab)
    require(sorted(found) == sorted(expected), f'provider attesi {sorted(expected)}, trovati {sorted(found)}')
    page = lab.app.start(lab.browser())
    require(page.buttons == sorted(expected), f'pulsanti attesi {sorted(expected)}: {page.describe()}')
    return found


def rejected(lab, words, text=None, **options):
    """Lo script si ferma, spiega il motivo e non cambia nulla."""
    before = installed(lab)
    code, output = provision(lab, text, **options)
    require(code != 0, 'lo script doveva fermarsi')
    require(all(word in output for word in words), f'il messaggio non nomina {", ".join(words)}')
    require(installed(lab) == before, 'lo script si è fermato dopo avere cambiato un provider')


def without_credentials(lab):
    """AC14-08"""
    def check(when):
        page = lab.app.start(lab.browser())
        access.form_of(page, 'kc-form-login')
        require(page.buttons == [], f'la pagina mostra pulsanti di provider: {page.describe()}')
        for username in ('production-demo', 'viewer-demo'):
            access.smoke.get_token(lab.issuer, username)
            browser = lab.browser()
            page = browser.submit(lab.app.start(browser), 'kc-form-login', username=username, password='demo-local-only')
            lab.app.finish(page)
        ok('AC14-08', f'{when}, nessun pulsante e accesso con gli utenti di prova')
    check('senza eseguire lo script')
    accepted(lab, EXAMPLE.read_bytes(), [])
    check('con il file di esempio non compilato')
    ok('AC14-09', 'nessun provider')


def one_and_two(lab):
    """AC14-09"""
    google, github = fake('google'), fake('github')
    accepted(lab, content(google=google), ['google'])
    ok('AC14-09', 'solo Google')
    lab.realm.call('DELETE', INSTANCES + '/google')
    accepted(lab, content(github=github), ['github'])
    ok('AC14-09', 'solo GitHub')
    first = accepted(lab, content(google, github), ['google', 'github'])
    ok('AC14-09', 'due provider')
    require(accepted(lab, content(google, github), first) == first, 'la ripetizione ha cambiato la configurazione')
    ok('AC14-09', 'ripetizione senza cambiamenti')
    require(accepted(lab, content(google=google), first) == first, 'il provider tolto dal file è cambiato')
    ok('AC14-09', 'provider tolto dal file, lasciato nel realm')

    for alias, pair in (('google', google), ('github', github)):
        for name, value in dict(providers_settings(), firstBrokerLoginFlowAlias='first broker login').items():
            require(first[alias].get(name) == value, f'{alias}: {name} diverso dal valore atteso')
        require(not lab.realm.call('GET', f'{INSTANCES}/{alias}/mappers'), f'{alias}: mapper presente')
        ok('AC14-07', f'Trust Email disattivata in {alias}, configurato dallo script')
        target = destination(lab, alias)
        query = {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(target).query).items()}
        require(target.startswith(AUTHORIZE[alias]), f'{alias}: destinazione inattesa')
        require(query.get('client_id') == pair[0], f'{alias}: client ID diverso da quello del file')
        require(query.get('redirect_uri') == f'{lab.issuer}/broker/{alias}/endpoint', f'{alias}: indirizzo di ritorno inatteso')
        require(query.get('prompt') == 'select_account', f'{alias}: prompt=select_account assente')
        ok('AC14-21', f'richiesta verso {alias} con prompt=select_account e indirizzo di ritorno della scheda')


def providers_settings():
    """Valori scritti qui di proposito: se cambiano nello script, la prova deve accorgersene."""
    return dict(enabled=True, trustEmail=False, storeToken=False, addReadTokenRoleOnCreate=False, linkOnly=False)


def destination(lab, alias):
    """Indirizzo verso cui Keycloak manderebbe il browser, senza raggiungerlo."""
    browser = lab.browser()
    page = lab.app.start(browser)
    try:
        browser.opener.open(urllib.parse.urljoin(lab.base, page.links['social-' + alias]), timeout=15).close()
    except urllib.error.HTTPError as response:
        with response:
            return response.headers.get('Location', '')
    raise Failed(f'{alias}: Keycloak non rimanda al provider')


def changed_credentials(lab):
    """AC14-09"""
    google, github = fake('google'), fake('github')
    found = accepted(lab, content(google, github), ['google', 'github'])
    require([found[a]['config']['clientId'] for a in ('google', 'github')] == [google[0], github[0]], 'client ID non aggiornato')
    ok('AC14-09', 'client ID aggiornato dal file')

    # Keycloak maschera il segreto: che sia davvero sostituito si vede solo accedendo a un provider
    # raggiungibile. La funzione che scrive è la stessa, il provider è quello simulato.
    lab.simulate()
    alias, person = access.A, lab.person(access.A, 'segreto')
    client = lab.simulated[alias].call('GET', '/clients?clientId=protoforge')[0]
    changed = secrets.token_urlsafe(32)
    lab.simulated[alias].call('PUT', '/clients/' + client['id'], dict(client, secret=changed))
    require(isinstance(lab.enter(lab.browser(), alias, person), access.Page), 'accesso riuscito con il segreto precedente')
    config = installed(lab)[alias]['config']
    extra = {k: v for k, v in config.items() if k not in ('clientId', 'clientSecret', *access.providers.CONFIG)}
    access.providers.ensure_provider(lab.realm, alias, 'oidc', 'protoforge', changed, extra)
    lab.app.finish(lab.enter(lab.browser(), alias, person))
    ok('AC14-09', 'segreto cambiato: prima rifiutato dal provider simulato, dopo la riscrittura accettato')
    for name in (access.A, access.B):
        lab.realm.call('DELETE', f'{INSTANCES}/{name}')


def unexpected_settings(lab):
    """AC14-09"""
    text = content(fake('google'), fake('github'))
    # Il provider alterato è il secondo: anche il primo deve restare com'era.
    path = INSTANCES + '/github'
    original = lab.realm.call('GET', path)
    for name, altered in (('trustEmail', dict(original, trustEmail=True)),
                          ('storeToken', dict(original, storeToken=True)),
                          ('config.prompt', dict(original, config=dict(original['config'], prompt='login')))):
        lab.realm.call('PUT', path, altered)
        rejected(lab, ['github', name], text)
        lab.realm.call('PUT', path, original)
        ok('AC14-09', f'{name} diverso dalle attese, nessuna modifica ai due provider')
    lab.realm.call('POST', path + '/mappers', dict(
        name='ruolo-automatico', identityProviderAlias='github', identityProviderMapper='oidc-hardcoded-role-idp-mapper',
        config=dict(syncMode='INHERIT', role='production')))
    rejected(lab, ['github', 'ruolo-automatico'], text)
    ok('AC14-04', 'mapper che assegna un ruolo, lo script si ferma e lo nomina')


def invalid_files(lab):
    """AC14-09"""
    client, secret = fake('google')
    for prefix, name in (('GOOGLE', 'google'), ('GITHUB', 'github')):
        rejected(lab, [prefix + '_CLIENT_SECRET è vuoto'], content(**{name: (client, '')}))
        rejected(lab, [prefix + '_CLIENT_ID è vuoto'], content(**{name: ('', secret)}))
        ok('AC14-09', f'{name}: client ID senza segreto e segreto senza client ID')
    with tempfile.TemporaryDirectory() as folder:
        rejected(lab, ['assente', '.env.identity-providers.example'], path=Path(folder) / 'assente.env')
    ok('AC14-09', 'file assente')
    rejected(lab, ['Riga 1'], secret + '\n')
    rejected(lab, ['Riga 5'], content(google=(client, secret)) + f'GOOGLE_SECRET={secret}\n')
    rejected(lab, ['GOOGLE_CLIENT_SECRET', 'più volte'], content(google=(client, secret)) + f'GOOGLE_CLIENT_SECRET={secret}\n')
    rejected(lab, ['UTF-8'], b'\xff\xfe' + secret.encode())
    ok('AC14-09', 'righe non valide, indicate per numero o chiave')


def unreachable(lab):
    """AC14-09"""
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        port = probe.getsockname()[1]
    text = content(fake('google'), fake('github'))
    rejected(lab, ['non raggiungibile'], text, issuer=f'http://localhost:{port}/realms/protoforge-local')
    ok('AC14-09', 'Keycloak non raggiungibile')
    wrong = fake('amministratore')[1]
    rejected(lab, ['HTTP 40', 'amministratore'], text, admin_password=wrong)
    ok('AC14-09', 'password dell\'amministratore errata')
    rejected(lab, ['solo realm di un Keycloak locale'], text, issuer='https://example.invalid/realms/protoforge-local')
    ok('AC14-09', 'indirizzo non locale rifiutato prima di leggere le credenziali')


def ignored(lab):
    """AC14-22"""
    if not shutil.which('git'):
        raise Failed('git non disponibile')
    def check(name):
        return subprocess.run(['git', '-C', str(ROOT), 'check-ignore', '-q', '--no-index', name]).returncode
    require(check('infra/.env.identity-providers') == 0, 'il file con i segreti non è ignorato da Git')
    require(check('infra/.env.identity-providers.example') == 1, 'il file di esempio risulta ignorato')
    values = [line.partition('=')[2] for line in EXAMPLE.read_text(encoding='utf-8').splitlines()
              if line and not line.startswith('#')]
    require(values == [''] * 4, 'il file di esempio non ha quattro chiavi vuote')
    ok('AC14-22', 'file con i segreti ignorato da Git, esempio senza valori')


if __name__ == '__main__':
    access.run(__doc__, [ignored, without_credentials, one_and_two, changed_credentials, unexpected_settings,
                         invalid_files, unreachable])
