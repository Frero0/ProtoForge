#!/usr/bin/env python3
"""Add Inventory to the local demo without replacing a realm, role, database or volume."""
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
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--project', default='protoforge-bootstrap')
p.add_argument('--issuer', default='http://localhost:8180/realms/protoforge-local')
p.add_argument('--output', type=Path, default=ROOT / 'infra/.env.inventory')
a = p.parse_args()
subprocess.run(['docker', 'compose', '-p', a.project, '-f', str(ROOT/'infra/compose.yaml'),
                'exec', '-T', 'postgres', 'bash', '/docker-entrypoint-initdb.d/20-inventory.sh'], check=True)
base = a.issuer.split('/realms/')[0]
form = urllib.parse.urlencode(dict(grant_type='password', client_id='admin-cli',
    username=os.environ.get('KEYCLOAK_ADMIN_USER', 'admin-local'),
    password=os.environ.get('KEYCLOAK_ADMIN_PASSWORD', 'admin-local-only'))).encode()
realm = a.issuer.split('/realms/')[1]
api = base + '/admin/realms/' + realm
admin = {'token': None, 'renew_at': 0.0}

def admin_token(force=False):
    # The admin-cli token is short-lived (60 s by default): renew it before it expires,
    # so slow administrative calls on some PCs do not end with 401 halfway through.
    if force or admin['token'] is None or time.monotonic() >= admin['renew_at']:
        started = time.monotonic()
        with urllib.request.urlopen(base+'/realms/master/protocol/openid-connect/token', data=form, timeout=5) as res:
            body = json.load(res)
        lifetime = int(body.get('expires_in', 60))
        admin['token'] = body['access_token']
        admin['renew_at'] = started + max(lifetime - max(15, lifetime // 4), lifetime / 2)
    return admin['token']

def call(method, path, body=None, retry=True):
    req = urllib.request.Request(api+path, data=json.dumps(body).encode() if body is not None else None,
            headers={'Authorization':'Bearer '+admin_token(force=not retry), 'Content-Type':'application/json'}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=5) as res:
            raw=res.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        # A 401 means the request was not processed: repeat it once with a new token.
        if e.code != 401 or not retry: raise
    return call(method, path, body, retry=False)

def ensure_role(path, name):
    try: return call('GET', path+'/'+name)
    except urllib.error.HTTPError as e:
        if e.code != 404: raise
    call('POST', path, {'name': name})
    return call('GET', path+'/'+name)

def client(name, config):
    found = call('GET','/clients?clientId='+name)
    if not found: call('POST','/clients',dict(clientId=name, **config))
    found = call('GET','/clients?clientId='+name)
    if len(found)!=1: raise RuntimeError('Client non univoco')
    return found[0]

def audience(c, name, audience):
    path='/clients/'+c['id']+'/protocol-mappers/models'
    expected={'name':name,'protocol':'openid-connect','protocolMapper':'oidc-audience-mapper',
        'config':{'included.custom.audience':audience,'id.token.claim':'false','access.token.claim':'true'}}
    matches=[m for m in call('GET',path) if m['name']==name]
    if not matches: call('POST',path,expected)
    elif matches[0]['protocolMapper']!=expected['protocolMapper'] or any(matches[0]['config'].get(k)!=v for k,v in expected['config'].items()):
        raise RuntimeError('Mapper esistente diverso: richiede verifica manuale')

human_role=ensure_role('/roles','inventory')
inv=client('protoforge-inventory',dict(enabled=True,protocol='openid-connect',bearerOnly=True,standardFlowEnabled=False,directAccessGrantsEnabled=False))
service=client('protoforge-production-service',dict(enabled=True,protocol='openid-connect',publicClient=False,
    serviceAccountsEnabled=True,standardFlowEnabled=False,directAccessGrantsEnabled=False,fullScopeAllowed=True))
if service.get('publicClient') or not service.get('serviceAccountsEnabled') or service.get('standardFlowEnabled') or service.get('directAccessGrantsEnabled'):
    raise RuntimeError('Client applicativo esistente incompatibile; nessuna sovrascrittura')
roles=[ensure_role('/clients/'+inv['id']+'/roles',n) for n in ('inventory.read','inventory.reserve','inventory.release')]
account=call('GET','/clients/'+service['id']+'/service-account-user')
call('POST','/users/'+account['id']+'/role-mappings/clients/'+inv['id'],roles)
audience(service,'inventory-audience','protoforge-inventory')
postman=client('protoforge-postman',{})
audience(postman,'inventory-audience','protoforge-inventory')
users=call('GET','/users?exact=true&username=inventory-demo')
if not users:
    call('POST','/users',dict(username='inventory-demo',enabled=True,emailVerified=True,firstName='Demo',lastName='Inventory',
        email='inventory-demo@example.invalid',credentials=[dict(type='password',value='demo-local-only',temporary=False)]))
    users=call('GET','/users?exact=true&username=inventory-demo')
call('POST','/users/'+users[0]['id']+'/role-mappings/realm',[human_role])
secret=call('GET','/clients/'+service['id']+'/client-secret')['value']
a.output.parent.mkdir(parents=True,exist_ok=True)
# Dedicated ignored local file; never print the secret or put it in the command line.
fd=os.open(a.output,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
with os.fdopen(fd,'w') as f:
    f.write('INVENTORY_SERVICE_SUBJECT='+account['id']+'\nINVENTORY_CLIENT_SECRET='+secret+'\n')
os.chmod(a.output,0o600)
print('Provisioning completato; configurazione privata scritta in',a.output)
