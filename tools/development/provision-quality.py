#!/usr/bin/env python3
"""Add Quality to the local demo: database, realm role, demo user and token audience.

It can be repeated: what already exists is checked, never replaced. No volume is deleted and
existing clients, users, passwords and mappers are left as they are.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
AUDIENCE = 'protoforge-quality'
MAPPER = 'quality-audience'
CLIENTS = ('protoforge-postman', 'protoforge-frontend-local')
ROLE, USER = 'quality', 'quality-demo'


class Realm:
    """Admin API of one realm. Without arguments it uses the administrator of the local development stack."""
    def __init__(self, issuer, username=None, password=None, context=None):
        base, self.name = issuer.split('/realms/')
        self.username = username or os.environ.get('KEYCLOAK_ADMIN_USER', 'admin-local')
        self.password = password or os.environ.get('KEYCLOAK_ADMIN_PASSWORD', 'admin-local-only')
        self.context = context
        self.token_url = base + '/realms/master/protocol/openid-connect/token'
        self.api = base + '/admin/realms/' + self.name
        self.token, self.renew_at = None, 0.0

    def admin_token(self, force=False):
        # The admin-cli token is short-lived (60 s by default): renew it before it expires.
        if force or self.token is None or time.monotonic() >= self.renew_at:
            form = urllib.parse.urlencode(dict(
                grant_type='password', client_id='admin-cli',
                username=self.username, password=self.password)).encode()
            started = time.monotonic()
            with urllib.request.urlopen(self.token_url, data=form, timeout=10, context=self.context) as response:
                body = json.load(response)
            self.token = body['access_token']
            self.renew_at = started + int(body.get('expires_in', 60)) / 2
        return self.token

    def call(self, method, path, body=None, retry=True):
        request = urllib.request.Request(
            self.api + path, data=None if body is None else json.dumps(body).encode(), method=method,
            headers={'Authorization': 'Bearer ' + self.admin_token(force=not retry), 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(request, timeout=10, context=self.context) as response:
                raw = response.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            # A 401 means the request was not processed: repeat it once with a new token.
            if error.code != 401 or not retry:
                raise
        return self.call(method, path, body, retry=False)

    def ensure_role(self):
        try:
            return self.call('GET', '/roles/' + ROLE), 'già presente'
        except urllib.error.HTTPError as error:
            if error.code != 404:
                raise
        self.call('POST', '/roles', {'name': ROLE, 'description': 'Personale di Qualità'})
        return self.call('GET', '/roles/' + ROLE), 'creato'

    def ensure_user(self, role):
        path, outcome = f'/users?exact=true&username={USER}', 'già presente'
        if not self.call('GET', path):
            self.call('POST', '/users', dict(
                username=USER, enabled=True, emailVerified=True, firstName='Demo', lastName='Quality',
                email=USER + '@example.invalid',
                credentials=[dict(type='password', value='demo-local-only', temporary=False)]))
            outcome = 'creato'
        mappings = '/users/' + self.call('GET', path)[0]['id'] + '/role-mappings/realm'
        if ROLE not in [r['name'] for r in self.call('GET', mappings)]:
            self.call('POST', mappings, [role])
            outcome += ', ruolo assegnato'
        return outcome

    def ensure_audience(self, client_id):
        found = self.call('GET', '/clients?clientId=' + client_id)
        if len(found) != 1:
            raise SystemExit(f'Client {client_id} assente dal realm {self.name}: reimportare il realm prima del provisioning')
        path = f'/clients/{found[0]["id"]}/protocol-mappers/models'
        expected = {'name': MAPPER, 'protocol': 'openid-connect', 'protocolMapper': 'oidc-audience-mapper',
                    'config': {'included.custom.audience': AUDIENCE, 'id.token.claim': 'false', 'access.token.claim': 'true'}}
        existing = next((m for m in self.call('GET', path) if m['name'] == MAPPER), None)
        if existing is None:
            self.call('POST', path, expected)
            return 'aggiunta'
        if existing['protocolMapper'] != expected['protocolMapper'] or \
                any(existing['config'].get(k) != v for k, v in expected['config'].items()):
            raise SystemExit(f'Mapper {MAPPER} di {client_id} diverso da quello atteso: nessuna sovrascrittura, verificarlo a mano')
        return 'già presente'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', default='protoforge-bootstrap', help='Compose project name')
    parser.add_argument('--issuer', default='http://localhost:8180/realms/protoforge-local')
    args = parser.parse_args()
    subprocess.run(['docker', 'compose', '-p', args.project, '-f', str(ROOT / 'infra/compose.yaml'), 'exec', '-T',
                    'postgres', 'bash', '/docker-entrypoint-initdb.d/30-quality.sh'], check=True, stdout=subprocess.DEVNULL)
    print('Database di Qualità: pronto')
    realm = Realm(args.issuer)
    role, outcome = realm.ensure_role()
    print(f'Ruolo {ROLE}: {outcome}')
    print(f'Utente {USER}: {realm.ensure_user(role)}')
    for client in CLIENTS:
        print(f'Audience {AUDIENCE} per {client}: {realm.ensure_audience(client)}')


if __name__ == '__main__':
    main()
