#!/usr/bin/env python3
"""Derive the RabbitMQ definitions file from x-topology, or compare it with the file or a live broker.

Only the Python standard library is used. Passwords are public demonstration values: the file
stores their salted SHA-256 hash, the format RabbitMQ imports. Salts are fixed so that the
output is reproducible and a difference in the file always means a difference in the topology.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import sys
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
CONTRACT = ROOT / 'contracts/events/events-v1.asyncapi.json'
TARGET = ROOT / 'infra/rabbitmq/definitions.json'
# Same public demonstration values as infra/.env.example.
PASSWORDS = {
    'production-service': 'production-broker-local-only',
    'quality-service': 'quality-broker-local-only',
    'maintenance-service': 'maintenance-broker-local-only',
    'broker-admin-local': 'admin-broker-local-only',
}


def salted(password, salt):
    """Hash in the format RabbitMQ imports: base64 of a 4-byte salt followed by SHA-256(salt + password)."""
    return base64.b64encode(salt + hashlib.sha256(salt + password.encode()).digest()).decode()


def password_hash(user):
    return salted(PASSWORDS[user], hashlib.sha256(('protoforge-local:' + user).encode()).digest()[:4])


def definitions(topology, password_hash=password_hash):
    """The production stack passes its own hashes, from generated secrets; the topology is always the contract's."""
    vhost = topology['virtualHost']
    users = topology['users']
    if {u['name'] for u in users} != set(PASSWORDS):
        raise SystemExit('Utenti del contratto diversi da quelli con credenziale dimostrativa')
    return {
        'vhosts': [{'name': vhost}],
        'users': [{'name': u['name'], 'password_hash': password_hash(u['name']),
                   'hashing_algorithm': 'rabbit_password_hashing_sha256', 'tags': u['tags'], 'limits': {}}
                  for u in users],
        'permissions': [dict(user=u['name'], vhost=vhost, **u['permissions']) for u in users],
        'topic_permissions': [dict(user=u['name'], vhost=vhost, **p) for u in users for p in u['topicPermissions']],
        'exchanges': [{'name': e['name'], 'vhost': vhost, 'type': e['type'], 'durable': e['durable'],
                       'auto_delete': e['autoDelete'], 'internal': False, 'arguments': {}}
                      for e in topology['exchanges']],
        'queues': [{'name': q['name'], 'vhost': vhost, 'durable': q['durable'],
                    'auto_delete': q['autoDelete'], 'arguments': q['arguments']} for q in topology['queues']],
        'bindings': [{'source': b['source'], 'vhost': vhost, 'destination': b['destination'],
                      'destination_type': 'queue', 'routing_key': b['routingKey'], 'arguments': {}}
                     for b in topology['bindings']],
    }


def live(base, user, password):
    """Read the broker through the management API and keep only what the contract describes."""
    auth = base64.b64encode(f'{user}:{password}'.encode()).decode()

    def get(path):
        request = urllib.request.Request(base + '/api/' + path, headers={'Authorization': 'Basic ' + auth})
        with urllib.request.urlopen(request, timeout=10) as response:
            return json.load(response)

    # /definitions is the only endpoint that also returns the password hashes. Names starting with
    # amq. are created by RabbitMQ itself: amq.rabbitmq.log appears after a restart.
    found = get('definitions')
    queues = [{k: v for k, v in q.items() if k != 'type'} for q in found['queues']]
    return {**{k: found[k] for k in ('users', 'permissions', 'topic_permissions', 'bindings')}, 'queues': queues,
            'vhosts': [{'name': v['name']} for v in found['vhosts']],
            'exchanges': [dict(e, internal=e.get('internal', False)) for e in found['exchanges']
                          if not e['name'].startswith('amq.')]}


def canonical(value):
    return {k: sorted(json.dumps(i, sort_keys=True) for i in v) for k, v in value.items()}


def differences(expected, actual):
    a, b = canonical(expected), canonical(actual)
    return [f'{side} {key}: {item}' for key in a for side, items in
            (('manca', [i for i in a[key] if i not in b[key]]), ('in più', [i for i in b[key] if i not in a[key]]))
            for item in items]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='fail if the versioned file differs from the contract')
    mode.add_argument('--live', metavar='URL', help='compare a running broker, for example http://localhost:15672')
    args = parser.parse_args()
    expected = definitions(json.loads(CONTRACT.read_text(encoding='utf-8'))['x-topology'])
    if args.live:
        found = differences(expected, live(args.live.rstrip('/'), os.environ.get('RABBITMQ_ADMIN_USER', 'broker-admin-local'),
                                           os.environ.get('RABBITMQ_ADMIN_PASSWORD', PASSWORDS['broker-admin-local'])))
    elif args.check:
        found = differences(expected, json.loads(TARGET.read_text(encoding='utf-8')))
    else:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        TARGET.write_text(json.dumps(expected, indent=2, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')
        print('Definizioni scritte in', TARGET.relative_to(ROOT).as_posix())
        return
    if found:
        sys.exit('Differenze rispetto a x-topology:\n' + '\n'.join(found))
    print('Topologia uguale a x-topology:', ', '.join(f'{len(v)} {k}' for k, v in expected.items()))


if __name__ == '__main__':
    main()
