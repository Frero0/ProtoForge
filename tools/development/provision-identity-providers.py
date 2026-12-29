#!/usr/bin/env python3
"""Configure Google and GitHub as login providers of a Keycloak on this PC (ADR-0010 §3).

Client IDs and secrets are read only from an ignored local file, never from arguments, and are
never printed. One provider is enough. The script can be repeated: client ID and secret are
rewritten from the file, any other setting that differs from the expected one stops it before
the first change. A provider removed from the file is left in the realm.

Without options it works on the development stack. With --production it works on the production stack (ADR-0011) through
the HTTPS address of the console: it asks for the administrator's password and verifies the certificate, always.
"""
import argparse
import getpass
import importlib.util
import os
from pathlib import Path
import ssl
import urllib.error
import urllib.parse

ROOT = Path(__file__).resolve().parents[2]
DEVELOPMENT = 'http://localhost:8180/realms/protoforge-local', ROOT / 'infra/.env.identity-providers'
PRODUCTION = 'https://localhost:9443/identity/realms/protoforge', ROOT / 'infra/production/secrets/identity-providers.env'
spec = importlib.util.spec_from_file_location('provision_quality', Path(__file__).with_name('provision-quality.py'))
provisioning = importlib.util.module_from_spec(spec)
spec.loader.exec_module(provisioning)

PROVIDERS = {'google': 'GOOGLE', 'github': 'GITHUB'}
# Settings that belong to one provider only: Keycloak adds the Google issuer by itself.
EXTRA = {'google': {'issuer': 'https://accounts.google.com'}, 'github': {}}
KEYS = [prefix + suffix for prefix in PROVIDERS.values() for suffix in ('_CLIENT_ID', '_CLIENT_SECRET')]

# The only definition of the settings every provider must have, simulated ones included.
SETTINGS = dict(
    enabled=True,
    trustEmail=False,                                   # ADR-0010 §2: an address does not prove possession
    storeToken=False,                                   # provider tokens are used only during the login
    addReadTokenRoleOnCreate=False,
    authenticateByDefault=False,
    linkOnly=False,
    firstBrokerLoginFlowAlias='first broker login',     # standard flow: confirmation and proof of possession
)
CONFIG = dict(
    prompt='select_account',                            # ADR-0010 §7
    syncMode='IMPORT',                                  # provider data is copied only when the user is created
)


class Refused(Exception):
    """A stop with a message for the person: it never contains credentials."""


def read_credentials(path):
    """Return {alias: (client id, secret)} for the providers filled in; name keys, never values."""
    try:
        lines = path.read_text(encoding='utf-8').splitlines()
    except FileNotFoundError:
        raise Refused(f'File {path} assente: copiare infra/.env.identity-providers.example e compilarlo') from None
    except (OSError, UnicodeDecodeError):
        raise Refused(f'File {path} non leggibile come testo UTF-8') from None
    values = {}
    for number, line in enumerate(lines, 1):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        key, separator, value = line.partition('=')
        key = key.strip()
        if not separator or key not in KEYS:
            raise Refused(f'Riga {number} del file non valida: sono ammesse solo {", ".join(KEYS)}')
        if key in values:
            raise Refused(f'{key} compare più volte nel file')
        values[key] = value.strip()
    found = {}
    for alias, prefix in PROVIDERS.items():
        names = prefix + '_CLIENT_ID', prefix + '_CLIENT_SECRET'
        pair = tuple(values.get(name, '') for name in names)
        if any(pair) and not all(pair):
            missing, present = names if not pair[0] else names[::-1]
            raise Refused(f'{missing} è vuoto ma {present} è compilato: servono entrambi, oppure nessuno dei due')
        if all(pair):
            found[alias] = pair
    return found


def differences(current, provider_id, extra, mappers):
    """Names of the settings that differ from the expected ones; values are not reported."""
    found = [name for name, value in dict(SETTINGS, providerId=provider_id).items() if current.get(name) != value]
    config = {k: v for k, v in current.get('config', {}).items() if k not in ('clientId', 'clientSecret')}
    expected = dict(CONFIG, **extra)
    found += ['config.' + name for name in sorted(config.keys() | expected.keys())
              if config.get(name) != expected.get(name)]
    if mappers:
        found.append('mapper: ' + ', '.join(sorted(m['name'] for m in mappers)))
    return found


def inspect(realm, alias, provider_id, extra):
    """Return the existing provider or None; stop if its settings are not the expected ones."""
    path = '/identity-provider/instances/' + alias
    try:
        current = realm.call('GET', path)
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        return None
    found = differences(current, provider_id, extra, realm.call('GET', path + '/mappers'))
    if found:
        raise Refused(f'Provider {alias} con impostazioni diverse da quelle attese ({"; ".join(found)}): '
                      'nessuna modifica, verificarlo dalla console')
    return current


def ensure_provider(realm, alias, provider_id, client_id, client_secret, extra=None):
    """Create the provider or rewrite its credentials. Keycloak masks the secret: it cannot be compared."""
    extra = extra or {}
    current = inspect(realm, alias, provider_id, extra)
    wanted = dict(SETTINGS, alias=alias, providerId=provider_id,
                  config=dict(CONFIG, **extra, clientId=client_id, clientSecret=client_secret))
    if current is None:
        realm.call('POST', '/identity-provider/instances', wanted)
        outcome = 'creato'
    else:
        realm.call('PUT', '/identity-provider/instances/' + alias, dict(current, **wanted))
        outcome = 'già presente, client ID e segreto riscritti dal file'
    if inspect(realm, alias, provider_id, extra) is None:
        raise Refused(f'Provider {alias} assente dopo la configurazione')
    return outcome


def administrator(arguments):
    """Personal administrator of the production stack: the password is typed or comes from the environment, never from an argument."""
    context = ssl.create_default_context()
    if arguments.ca:
        try:
            context.load_verify_locations(arguments.ca)
        except (OSError, ssl.SSLError):
            raise Refused(f'{arguments.ca} non è un certificato di autorità leggibile') from None
    password = os.environ.get('KEYCLOAK_ADMIN_PASSWORD') or getpass.getpass(f'Password di {arguments.admin}: ')
    if not password:
        raise Refused('Password dell\'amministratore vuota')
    return dict(username=arguments.admin, password=password, context=context)


def configure(credentials, realm):
    # Both providers are inspected before the first change.
    present = {alias: inspect(realm, alias, alias, EXTRA[alias]) for alias in credentials}
    for alias in PROVIDERS:
        if alias in present:
            print(f'Provider {alias}: {ensure_provider(realm, alias, alias, *credentials[alias], EXTRA[alias])}')
            continue
        installed = alias in [p['alias'] for p in realm.call('GET', '/identity-provider/instances')]
        print(f'Provider {alias}: senza credenziali nel file, ' +
              ('lasciato com\'è nel realm' if installed else 'non configurato'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--production', action='store_true', help='production stack, through the console on https://localhost:9443')
    parser.add_argument('--issuer', help=f'realm address (default: {DEVELOPMENT[0]}; with --production {PRODUCTION[0]})')
    parser.add_argument('--config', type=Path, help='local file with the credentials (default: infra/.env.identity-providers; '
                                                    'with --production infra/production/secrets/identity-providers.env)')
    parser.add_argument('--admin', default='primo-amministratore', help='with --production, name of the administrator')
    parser.add_argument('--ca', type=Path, metavar='FILE', help='with --production, local authority certificate if this PC does not trust it')
    args = parser.parse_args()
    issuer, config = PRODUCTION if args.production else DEVELOPMENT
    issuer, config = args.issuer or issuer, args.config or config
    url = urllib.parse.urlparse(issuer)
    if url.scheme != ('https' if args.production else 'http') or url.hostname not in ('localhost', '127.0.0.1') or '/realms/' not in url.path:
        parser.error('sono accettati solo realm di un Keycloak locale, su HTTP oppure, con --production, su HTTPS')
    try:
        credentials = read_credentials(config)
        configure(credentials, provisioning.Realm(issuer, **administrator(args) if args.production else {}))
    except Refused as error:
        raise SystemExit(str(error)) from None
    except urllib.error.HTTPError as error:
        raise SystemExit(f'Keycloak ha rifiutato la richiesta: HTTP {error.code}. Controllare realm e amministratore') from None
    except OSError as error:
        if isinstance(reason := getattr(error, 'reason', None), ssl.SSLCertVerificationError):
            raise SystemExit(f'Certificato di {url.netloc} non riconosciuto ({reason.verify_message}): '
                             'eseguire «mkcert -install», oppure indicare rootCA.pem con --ca') from None
        raise SystemExit(f'Keycloak non raggiungibile su {url.scheme}://{url.netloc}: avviarlo e ripetere') from None


if __name__ == '__main__':
    main()
