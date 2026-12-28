#!/usr/bin/env python3
"""Confronta il realm production con quello dello stack locale: durate, ruoli, client, mapper, audience e service account.

Le sole differenze ammesse sono elencate qui sotto, una per una: una in più, una in meno o una diversa fa fallire la prova.
Richiede Keycloak e PostgreSQL dello stack locale accesi; aggiunge con gli script esistenti ciò che non è nel file del realm.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('provision_quality', ROOT / 'tools/development/provision-quality.py')
provisioning = importlib.util.module_from_spec(spec)
spec.loader.exec_module(provisioning)

FILE = ROOT / 'infra/production/keycloak/protoforge-realm.json'
LOCAL_FILE = ROOT / 'infra/keycloak/protoforge-local-realm.json'
SERVICE = 'protoforge-production-service'
# Lo stesso client con un nome proprio in ciascuno stack.
FRONTEND = {'protoforge-frontend': 'frontend', 'protoforge-frontend-local': 'frontend'}

# Voce: (valore locale, valore production). None: la voce non esiste.
INTENDED = {
    # Nome del realm e indirizzi: ADR-0011 §2 e §4.
    'realm.realm': ('protoforge-local', 'protoforge'),
    'client.frontend.clientId': ('protoforge-frontend-local', 'protoforge-frontend'),
    'client.frontend.name': ('Frontend locale ProtoForge', 'ProtoForge'),
    'client.frontend.redirectUris': (['http://localhost:5173/auth/callback'], ['https://localhost/auth/callback']),
    'client.frontend.attributes.post.logout.redirect.uris': ('http://localhost:5173/', 'https://localhost/'),
    # Pagina e login hanno la stessa origine: nessun permesso fra origini diverse.
    'client.frontend.webOrigins': (['http://localhost:5173'], []),
    # HTTPS obbligatorio, tranne che dalla rete interna.
    'realm.sslRequired': ('none', 'external'),
    # HSTS tolto: impedirebbe lo sviluppo in HTTP su localhost.
    'realm.browserSecurityHeaders.strictTransportSecurity': ('max-age=31536000; includeSubDomains', ''),
    # Nessun client Postman e nessuna persona: le password di prova sono pubbliche.
    'client.protoforge-postman': ('presente', None),
    'users': (['inventory-demo', 'maintenance-demo', 'production-demo', 'quality-demo', 'viewer-demo'], []),
    # Un client «bearer only» non accede mai: Keycloak completa questa voce in modo diverso se nasce da un file o dalle API.
    'client.protoforge-inventory.publicClient': (True, False),
    # Il service account ha soltanto i ruoli che servono, senza quelli predefiniti delle persone.
    'service.realmRoles': (['default-roles-protoforge-local'], []),
}


def flat(prefix, value):
    if isinstance(value, dict):
        return {k: v for name, inner in value.items() for k, v in flat(f'{prefix}.{name}', inner).items()}
    return {prefix: sorted(value) if isinstance(value, list) else value}


def files():
    return [json.loads(path.read_text(encoding='utf-8')) for path in (FILE, LOCAL_FILE)]


def keys():
    """Voci del realm e dei client che almeno uno dei due file decide: le altre sono valori predefiniti di Keycloak."""
    structure = {'roles', 'clients', 'users'}
    realm = {key for source in files() for key in source} - structure
    client = {key for source in files() for item in source['clients'] for key in item} - {'protocolMappers', 'secret'}
    attributes = {key for source in files() for item in source['clients'] for key in item.get('attributes', {})}
    return realm, client, attributes


def describe(realm, roles, clients, client_roles, service, users, providers):
    realm_keys, client_keys, attributes = keys()
    found = {k: v for key in realm_keys for k, v in flat(f'realm.{key}', realm.get(key)).items()}
    found['roles'] = sorted(name for name in roles if name not in ('offline_access', 'uma_authorization') and not name.startswith('default-roles-'))
    for client in clients:
        name = client['clientId']
        if not name.startswith('protoforge-'):
            continue
        if name == 'protoforge-postman':
            found['client.protoforge-postman'] = 'presente'
            continue
        name = FRONTEND.get(name, name)
        for key in client_keys:
            value = client.get(key)
            if key == 'attributes':
                # «+» è il valore che Keycloak aggiunge all'importazione: gli indirizzi di uscita sono quelli di ritorno.
                value = {k: v for k, v in (value or {}).items() if k in attributes and v != '+'}
            found.update(flat(f'client.{name}.{key}', value))
        for mapper in client.get('protocolMappers') or []:
            # Keycloak aggiunge da sé, a volte, la terza destinazione con il valore predefinito.
            config = {k: v for k, v in mapper['config'].items() if (k, v) != ('userinfo.token.claim', 'false')}
            found.update(flat(f'client.{name}.mapper.{mapper["name"]}', dict(protocol=mapper['protocol'], protocolMapper=mapper['protocolMapper'], config=config)))
    return {**found, 'client.protoforge-inventory.roles': sorted(client_roles), 'service.clientRoles': sorted(service[0]),
            'service.realmRoles': sorted(service[1]), 'users': sorted(users), 'providers': sorted(providers)}


def live(realm):
    clients = realm.call('GET', '/clients?max=200')
    ids = {client['clientId']: client['id'] for client in clients}
    account = realm.call('GET', f'/clients/{ids[SERVICE]}/service-account-user')['id']
    inventory = ids['protoforge-inventory']
    def names(path):
        return [item['name'] for item in realm.call('GET', path)]
    return describe(realm.call('GET', ''), names('/roles?max=200'), clients, names(f'/clients/{inventory}/roles'),
                    (names(f'/users/{account}/role-mappings/clients/{inventory}'), names(f'/users/{account}/role-mappings/realm')),
                    [user['username'] for user in realm.call('GET', '/users?max=200')],
                    [provider['alias'] for provider in realm.call('GET', '/identity-provider/instances')])


def compare(local, production):
    """Differenze non previste e differenze previste che non ci sono."""
    found = {key: (local.get(key), production.get(key)) for key in sorted(local.keys() | production.keys()) if local.get(key) != production.get(key)}
    return ([f'non prevista · {key}: locale {a!r}, production {b!r}' for key, (a, b) in found.items() if INTENDED.get(key) != (a, b)]
            + [f'prevista ma assente · {key}' for key in INTENDED if key not in found])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', default='protoforge-bootstrap', help='progetto Compose dello stack locale')
    parser.add_argument('--issuer', default='http://localhost:8180/realms/protoforge-local')
    parser.add_argument('--save', type=Path, help='scrive la descrizione del realm locale, senza segreti')
    arguments = parser.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        for name, extra in (('inventory', ['--output', str(Path(folder) / 'inventory.env')]), ('quality', []), ('maintenance', [])):
            subprocess.run([sys.executable, str(ROOT / f'tools/development/provision-{name}.py'), '--project', arguments.project,
                            '--issuer', arguments.issuer, *extra], check=True, stdout=subprocess.DEVNULL, env=os.environ)
    local = live(provisioning.Realm(arguments.issuer))
    if arguments.save:
        arguments.save.write_text(json.dumps(local, indent=1), encoding='utf-8')
    production = from_file()
    if problems := compare(local, production):
        sys.exit('FALLITO, realm production diverso dal locale:\n' + '\n'.join(problems))
    print(f'AC15-24 · {len(production)} voci confrontate con il realm locale, {len(INTENDED)} differenze, tutte volute: riuscito')


# Valori che Keycloak completa da solo quando il file non li indica.
DEFAULTS = dict(publicClient=False, bearerOnly=False, implicitFlowEnabled=False, serviceAccountsEnabled=False, fullScopeAllowed=True,
                redirectUris=[], webOrigins=[], standardFlowEnabled=True, directAccessGrantsEnabled=False)


def from_file():
    source = files()[0]
    clients = [{**DEFAULTS, **client} for client in source['clients']]
    service = next(user for user in source['users'] if user.get('serviceAccountClientId') == SERVICE)
    return describe(source, [role['name'] for role in source['roles']['realm']], clients,
                    [role['name'] for role in source['roles']['client']['protoforge-inventory']],
                    (service['clientRoles']['protoforge-inventory'], service.get('realmRoles', [])),
                    [user['username'] for user in source['users'] if 'serviceAccountClientId' not in user], [])


if __name__ == '__main__':
    main()
