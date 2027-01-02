#!/usr/bin/env python3
"""TSK-10 with three real JVMs, RabbitMQ and a disposable PostgreSQL, reusing the TSK-04 rig.
Requires Docker, Java 25, the three JARs built, Python cryptography and jsonschema. No existing volume is used.
Runs every scenario of contracts/events with the relays and the listeners of the services at work, validates each
response against its OpenAPI, kills processes in the failure windows and restarts everything, broker included.
"""
import base64
from http.client import HTTPException as http_errors
import importlib.util
import json
from pathlib import Path
import platform
import re
import subprocess
import time
import urllib.parse
import urllib.request
import uuid
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('reservations', ROOT / 'tools/testing/material-reservations-distributed.py')
base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)


def load(path): return json.loads((ROOT / path).read_text())


DATA = load('contracts/events/events-demo-data.json')
EVENTS = load('contracts/events/events-v1.asyncapi.json')
EXAMPLES = load('contracts/production/work-orders-demo-data.json')['examples']
APIS = [load('contracts/' + p) for p in ('quality/quality-inspections-v1.openapi.json', 'rework/rework-v1.openapi.json',
                                         'work-planning/work-planning-v1.openapi.json')]
ORDERS = base.PROD
QUALITY = '/api/quality'
EXCHANGE = 'protoforge.events'
PRODUCER = {'production.operation-completed': 'production', 'production.rework-completed': 'production', 'quality.inspection-recorded': 'quality'}
SCHEMA = {'production.operation-completed': 'OperationCompletedEvent', 'production.rework-completed': 'ReworkCompletedEvent',
          'quality.inspection-recorded': 'InspectionRecordedEvent'}
CONSUMER = {'quality.production-events': 'quality', 'production.quality-events': 'production'}
RESULT = re.compile(r'Evento \S+ \S+: ([A-Z_]+), tentativo (\d+)')
DEAD = re.compile(r'Messaggio in DLQ: ([A-Z_]+), evento .*?, tentativi (\d+)')


def until(what, condition, seconds=20):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        value = condition()
        if value: return value
        time.sleep(.05)
    raise AssertionError('Non osservato in tempo: ' + what)


def conforms(method, path, status, value):
    if status in (401, 403): return
    parts = path.split('/')
    for api in APIS:
        for template, operations in api['paths'].items():
            t = template.split('/')
            if len(t) == len(parts) and all(a == b or a.startswith('{') for a, b in zip(t, parts)) and method.lower() in operations:
                responses = operations[method.lower()]['responses']
                assert str(status) in responses, (method, path, status, value)
                media = 'application/json' if status < 400 else 'application/problem+json'
                schema = dict(responses[str(status)]['content'][media]['schema'], components=api['components'])
                Draft202012Validator(schema, format_checker=FormatChecker()).validate(value); return


class Rig(base.Rig):
    """Production, Inventory and Quality, each with its own database, and a broker with the versioned definitions."""
    def __init__(self):
        super().__init__()
        self.ports['quality'] = base.free_port(); self.q = 'http://127.0.0.1:' + str(self.ports['quality'])
        self.broker = 'pf-broker-' + uuid.uuid4().hex[:12]; amqp, self.management = base.free_port(), base.free_port()
        self.env.update(RABBITMQ_PORT=str(amqp), QUALITY_PORT=str(self.ports['quality']), QUALITY_DB_PASSWORD='quality-local-only')
        self.inspector = self.identity.token('quality', aud='protoforge-quality')
        self.amqp = amqp; self.cursor = {}

    def start_db(self):
        super().start_db()
        # As on an existing volume: the script of Quality runs on a server that already has the other databases.
        with open(ROOT / 'infra/postgres/30-quality.sh') as script:
            subprocess.run(['docker', 'exec', '-i', '-e', 'QUALITY_DB_NAME=quality', '-e', 'QUALITY_DB_USER=quality_app',
                            '-e', 'QUALITY_DB_PASSWORD=quality-local-only', self.container, 'bash', '-s'], stdin=script, check=True, capture_output=True)
    def bind_port(self):
        super().bind_port()
        self.env['QUALITY_DB_URL'] = self.env['PRODUCTION_DB_URL'].replace('/production?', '/quality?')
    def start_broker(self):
        # Fixed host ports: the services must find the broker again after a real stop.
        subprocess.run(['docker', 'run', '-d', '--name', self.broker, '--hostname', 'rabbitmq', '-p', f'127.0.0.1:{self.amqp}:5672', '-p', f'127.0.0.1:{self.management}:15672',
                        '-v', f'{ROOT}/infra/rabbitmq/protoforge.conf:/etc/rabbitmq/conf.d/20-protoforge.conf:ro',
                        '-v', f'{ROOT}/infra/rabbitmq/definitions.json:/etc/rabbitmq/protoforge-definitions.json:ro', 'rabbitmq:4.4.2-management'], check=True, capture_output=True)
        self.broker_ready()
    def broker_ready(self):
        # Over HTTP: rabbitmqctl, run as root while the node starts, would create the Erlang cookie with the wrong owner.
        def ready():
            try: return {q['name'] for q in self.manage('queues') if q.get('state') == 'running'} >= set(CONSUMER)
            except (OSError, ValueError, http_errors): return False
        until('broker pronto', ready, 60)
    def stop_broker(self): subprocess.run(['docker', 'stop', self.broker], check=True, capture_output=True)
    def restart_broker(self): subprocess.run(['docker', 'start', self.broker], check=True, capture_output=True); self.broker_ready()

    def start(self, s, seed=False, jar=None):
        if s != 'quality': super().start(s, seed, jar)
        else:
            # The base rig knows two services: the health of Quality is checked through the address of the second one.
            other, self.i = self.i, self.q
            try: super().start(s, jar=jar)
            finally: self.i = other
        # A new process writes a new log.
        self.cursor[s] = 0; self.log = getattr(self, 'log', {}); self.log[s] = Path(self.logs[-1].name)
    def lines(self, s): return self.log[s].read_text(errors='replace').splitlines()
    def close(self):
        super().close()
        subprocess.run(['docker', 'rm', '-f', '-v', self.broker], capture_output=True)

    # -- management API, with the administrator of the demo broker
    def manage(self, path, body=None):
        request = urllib.request.Request(f'http://127.0.0.1:{self.management}/api/{path}', data=None if body is None else json.dumps(body).encode(),
                                         headers={'Content-Type': 'application/json', 'Authorization': 'Basic ' + base64.b64encode(b'broker-admin-local:admin-broker-local-only').decode()})
        with urllib.request.urlopen(request, timeout=5) as response: return json.load(response)
    def publish(self, key, payload):
        return self.manage(f'exchanges/%2F/{EXCHANGE}/publish', dict(properties=dict(content_type='application/json', delivery_mode=2), routing_key=key, payload=payload, payload_encoding='string'))['routed']
    def depth(self, queue):
        out = subprocess.run(['docker', 'exec', self.broker, 'rabbitmqctl', '-q', 'list_queues', '--no-table-headers', 'name', 'messages'], text=True, capture_output=True).stdout
        return next((int(l.split('\t')[1]) for l in out.splitlines() if l.split('\t')[0] == queue), None)
    def take(self, queue): return self.manage('queues/%2F/' + urllib.parse.quote(queue) + '/get', dict(count=50, ackmode='ack_requeue_false', encoding='auto'))

    # -- services
    def call(self, method, path, body=None, expect=None, token=None):
        quality = path.startswith(QUALITY)
        status, value, _ = base.http(self.q if quality else self.p, path, method, body, token or (self.inspector if quality else self.human), expect)
        conforms(method, path, status, value)
        return status, value
    def outbox(self, s, where='true'): return int(self.sql(s, 'SELECT count(*) FROM outbox_events WHERE ' + where).stdout)
    def quiet(self):
        """Nothing to publish and nothing in the queues."""
        until('outbox pubblicate', lambda: self.outbox('production', 'published_at IS NULL') + self.outbox('quality', 'published_at IS NULL') == 0)
        until('code vuote', lambda: all(self.depth(q) == 0 for q in CONSUMER))


class Scenario:
    def __init__(self, r, scenario):
        self.r = r; self.steps = scenario['steps']; self.id = scenario['id']; self.published = {s: r.outbox(s) for s in ('production', 'quality')}
        self.orders = {}
        for alias in ('PF026', 'PFD005'):
            if alias in scenario['setup']: self.orders[alias] = self.order(alias)

    def order(self, alias):
        order = self.r.call('POST', ORDERS, dict(EXAMPLES['create' if alias == 'PF026' else 'secondCreate'], code=DATA['aliases'][alias]['workOrderCode']), 201)[1]
        self.r.reserve(order['id'], expect=201)
        return order['id']

    def run(self):
        for index, step in enumerate(self.steps):
            try: self.step(index, step)
            except AssertionError as e: raise AssertionError(f"{self.id} passo {step['n']} {step['action']}: {e}") from e

    def path(self, step):
        order = self.orders[step['order']]; piece = step.get('pieceId'); number = step.get('inspectionNumber')
        return {'completeOperation': f"{ORDERS}/{order}/work-plan/operations/{step.get('sequence')}/completion", 'replayCompletion': f"{ORDERS}/{order}/work-plan/operations/{step.get('sequence')}/completion",
                'getQuality': f'{ORDERS}/{order}/quality', 'requestRework': f'{ORDERS}/{order}/pieces/{piece}/reworks/{number}',
                'completeRework': f'{ORDERS}/{order}/pieces/{piece}/reworks/{number}/completion', 'getLot': f'{QUALITY}/work-orders/{order}/lot',
                'getPiece': f'{QUALITY}/work-orders/{order}/pieces/{piece}', 'inspect': f'{QUALITY}/work-orders/{order}/pieces/{piece}/inspections/{number}'}[step['action']]

    def step(self, index, step):
        r = self.r; action = step['action']; expect = step.get('expect', {})
        following = self.steps[index + 1:index + 3]
        if action == 'stopBroker': return r.stop_broker()
        if action == 'startBroker': return r.restart_broker()
        if action == 'relay': return self.relay(step, expect)
        if action == 'consume': return self.consume(step, expect)
        if action in ('publishCopy', 'publishRaw'): return self.by_hand(step, expect)
        if action == 'getDlq':
            until('messaggi in DLQ', lambda: r.depth(step['queue']) == expect['messages']); return
        if action == 'republishFromDlq':
            message, = r.take(step['queue'])
            assert r.publish(message['properties']['headers']['x-death'][0]['routing-keys'][0], message['payload']); return
        if action == 'inspectRange':
            code = DATA['aliases'][step['order']]['workOrderCode']
            for n in range(step['from'], step['to'] + 1):
                value = r.call('PUT', f"{QUALITY}/work-orders/{self.orders[step['order']]}/pieces/{code}-P{n:03d}/inspections/1", step['body'], expect['http'])[1]
                assert value['status'] == expect['status']
            return
        if action == 'completeOperation':
            r.call('PUT', f"{ORDERS}/{self.orders[step['order']]}/work-plan/operations/{step['sequence']}/assignment", dict(machineId=step['machineId'], operatorId=step['operatorId']), 200)
            # The relay and the listener never stop: a fault of the next steps has to be in place before the fact.
            if any(s.get('fault') == 'stop-after-confirm' for s in self.steps[index + 1:index + 3]): block_marking(r)
            if any(s.get('failedAttempts') for s in following): quality_database(r, False)
        rows = r.outbox('production')
        method = 'GET' if action.startswith('get') else 'PUT' if action in ('inspect', 'requestRework') else 'POST'
        status, value = r.call(method, self.path(step), None if method == 'GET' else step.get('body', {}))
        assert status == expect['http'], (status, value)
        for key in ('code', 'status', 'closable', 'counts', 'quantity', 'firstPieceId', 'lastPieceId', 'nextInspectionNumber'):
            if key in expect: assert value[key] == expect[key], (key, value)
        if 'inspections' in expect: assert len(value['inspections']) == expect['inspections'], value
        if 'registeredPieces' in expect: assert len(value['pieces']) == expect['registeredPieces'], value
        if 'outboxRowsAdded' in expect: assert r.outbox('production') - rows == expect['outboxRowsAdded'], 'righe outbox'
        if action == 'completeOperation': self.completed = value
        if expect.get('sameCompletion'): assert value == self.completed, value
        if 'lastOperation' in expect:
            body = json.loads(r.sql('production', 'SELECT body FROM outbox_events ORDER BY id DESC LIMIT 1').stdout)
            assert body['payload']['lastOperation'] is expect['lastOperation'], body

    def relay(self, step, expect):
        r = self.r; s = step['service']
        if step.get('fault') == 'stop-after-confirm':
            # The broker has confirmed and the transaction that marks the row is still open: the process dies there.
            until('relay fermo dopo la conferma', lambda: r.sql('production', "SELECT count(*) FROM pg_stat_activity WHERE wait_event='PgSleep'").stdout.strip() != '0')
            r.stop('production', crash=True)
            until('transazione annullata', lambda: r.sql('production', "SELECT count(*) FROM pg_stat_activity WHERE datname='production' AND usename='production_app'").stdout.strip() == '0')
            assert r.outbox('production', 'published_at IS NULL') == expect['unpublishedRows']
            r.sql('production', 'DROP TRIGGER test_hold ON outbox_events; DROP FUNCTION test_hold();')
            r.start('production'); return
        if expect.get('unpublishedRows'):
            until('tentativo di pubblicazione', lambda: r.outbox(s, 'published_at IS NULL AND attempts > 0') == expect['unpublishedRows']); return
        until('righe pubblicate', lambda: r.outbox(s, 'published_at IS NULL') == 0, 45)
        wanted = expect.get('published') or [t for t, n in expect['publishedCount'].items() for _ in range(n)]
        bodies = [json.loads(l) for l in r.sql(s, f'SELECT body FROM outbox_events ORDER BY id OFFSET {self.published[s]}').stdout.splitlines()]
        self.published[s] += len(bodies)
        assert [b['eventType'] for b in bodies] == wanted, bodies
        for b in bodies:
            Draft202012Validator({'$ref': '#/components/schemas/' + SCHEMA[b['eventType']], 'components': EVENTS['components']}, format_checker=FormatChecker()).validate(b)

    def consume(self, step, expect):
        r = self.r; s = CONSUMER[step['queue']]
        failures = step.get('failedAttempts', 0)
        if failures == 2:
            until('secondo tentativo fallito', lambda: any('tentativo 2:' in l for l in r.lines(s)[r.cursor[s]:])); quality_database(r, True)
        wanted = expect.get('results') or [k for k, n in expect['resultCounts'].items() for _ in range(n)]
        def results():
            found = []
            for line in r.lines(s)[r.cursor[s]:]:
                if m := RESULT.search(line): found.append((m[1], None, int(m[2])))
                elif m := DEAD.search(line): found.append(('DEAD_LETTERED', m[1], int(m[2])))
            return found if len(found) >= len(wanted) else None
        found = until(f'risultati {wanted}', results)
        until('messaggi confermati', lambda: r.depth(step['queue']) == 0)
        found = results(); r.cursor[s] = len(r.lines(s))
        assert [f[0] for f in found] == wanted, found
        if 'reason' in expect: assert found[0][1] == expect['reason'], found
        if 'attempts' in expect: assert found[0][2] == expect['attempts'], found
        if failures == 3: quality_database(r, True)

    def by_hand(self, step, expect):
        if step['action'] == 'publishRaw': key, payload = step['routingKey'], step['body']
        else:
            key = step['eventType']; s = PRODUCER[key]
            aggregate, version = (f"{self.orders[step['order']]}:{step['sequence']}", None) if 'sequence' in step else (step['pieceId'], step['inspectionNumber'])
            where = f"event_type='{key}' AND aggregate_id='{aggregate}'" + (f' AND aggregate_version={version}' if version else '')
            payload = self.r.sql(s, 'SELECT body FROM outbox_events WHERE ' + where).stdout.strip()
            if 'change' in step:
                event = json.loads(payload)
                for path, value in step['change'].items():
                    *parents, field = path.split('.'); target = event
                    for p in parents: target = target[p]
                    target[field] = value
                payload = json.dumps(event)
        assert self.r.publish(key, payload) == bool(expect['routedTo'])


def block_marking(r):
    r.sql('production', "CREATE FUNCTION test_hold() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(1.5); RETURN NEW; END $$; "
          'CREATE TRIGGER test_hold BEFORE UPDATE ON outbox_events FOR EACH ROW EXECUTE FUNCTION test_hold();')


def quality_database(r, available):
    """Only the database of Quality becomes unreachable: Production, on the same server, goes on working."""
    r.sql('postgres', f"ALTER DATABASE quality ALLOW_CONNECTIONS {str(available).lower()};")
    if not available: r.sql('postgres', "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='quality';")
    # Quality's pool replaces its broken connections in its own time: the next steps start once reads answer again.
    else: until('letture di Qualità di nuovo disponibili', lambda: r.call('GET', QUALITY + '/lots')[0] == 200, 30)


def isolate(r):
    """Empty queues and tables and the initial stock, in the disposable databases."""
    r.quiet()
    for queue in CONSUMER: r.take(queue + '.dlq')
    r.sql('quality', 'TRUNCATE completed_reworks, inspections, pieces, lots, operation_completions, inbox_events, outbox_events;')
    r.sql('production', 'TRUNCATE piece_reworks, inspection_outcomes, inspected_pieces, inbox_events, outbox_events, work_plan_completions, work_plan_assignments, work_plan_operations;')
    for line in r.sql('production', "SELECT work_order_id, id FROM material_attempts WHERE status='RESERVED';").stdout.split():
        r.action(*line.split('|'), 'release', 200)
    r.sql('production', 'TRUNCATE work_orders CASCADE;')
    for s in ('production', 'quality'): r.cursor[s] = len(r.lines(s))


def main():
    r = Rig()
    print('Evidence logs:', r.tmp, flush=True)
    try:
        r.start_broker(); r.start_db(); r.start('production'); r.provision(); r.start('inventory', seed=True); r.start('quality')
        for owner, foreign in (('production', 'quality'), ('quality', 'production'), ('quality', 'inventory')):
            assert r.sql(foreign, 'SELECT 1;', owner + '_app', owner + '-local-only', check=False).returncode != 0, (owner, foreign)
        base.check('AC10-01 tre servizi avviati con database propri: nessun ruolo si connette a quello di un altro')
        for scenario in DATA['scenarios']:
            isolate(r)
            started = time.monotonic(); s = Scenario(r, scenario); s.run(); r.quiet()
            base.check(f"{scenario['id']}: {len(scenario['steps'])} passi con servizi, relay e listener reali, {time.monotonic() - started:.1f} s")
        # SIGKILL after the commit of the completion and before any publication: the broker is down, so nothing has left.
        isolate(r); s = Scenario(r, dict(id='sigkill', setup='PFD005', steps=[])); order = s.orders['PFD005']
        r.call('PUT', f'{ORDERS}/{order}/work-plan/operations/1/assignment', dict(machineId='MC-CNC-01', operatorId='OP-04'), 200)
        r.stop_broker()
        r.call('POST', f'{ORDERS}/{order}/work-plan/operations/1/completion', {}, 200)
        r.stop('production', crash=True)
        assert r.outbox('production', 'published_at IS NULL') == 1
        r.restart_broker(); r.start('production')
        until('lotto aperto dopo il riavvio', lambda: r.call('GET', f'{QUALITY}/work-orders/{order}/lot')[0] == 200, 45)
        base.check('AC10-04 SIGKILL di Produzione fra commit e pubblicazione: al riavvio l\'evento parte e il lotto si apre')
        # A message that waits while Quality is down, then a restart of everything, broker and database included.
        piece = DATA['aliases']['PFD005']['workOrderCode'] + '-P001'
        r.call('PUT', f'{QUALITY}/work-orders/{order}/pieces/{piece}/inspections/1', dict(outcome='REJECTED', defectCode='SURFACE_DEFECT', notes='solo in Qualità'), 201)
        until('esito in Produzione', lambda: r.call('GET', f'{ORDERS}/{order}/quality')[1]['counts']['rejected'] == 1)
        assert 'solo in Qualità' not in json.dumps(r.call('GET', f'{ORDERS}/{order}/quality')[1], ensure_ascii=False)
        r.call('PUT', f'{ORDERS}/{order}/pieces/{piece}/reworks/1', {}, 201)
        r.stop('quality', crash=True)
        r.call('POST', f'{ORDERS}/{order}/pieces/{piece}/reworks/1/completion', {}, 200)
        until('evento in coda', lambda: r.outbox('production', 'published_at IS NULL') == 0 and r.depth('quality.production-events') == 1)
        for name in ('production', 'inventory'): r.stop(name)
        subprocess.run(['docker', 'restart', r.container], check=True, capture_output=True)
        r.stop_broker(); r.restart_broker()
        until('PostgreSQL', lambda: r.sql('production', 'SELECT 1;', check=False).returncode == 0)
        r.bind_port(); assert r.depth('quality.production-events') == 1
        r.start('inventory'); r.start('production'); r.start('quality')
        until('pezzo da riverificare', lambda: r.call('GET', f'{QUALITY}/work-orders/{order}/pieces/{piece}')[1]['nextInspectionNumber'] == 2)
        assert r.call('GET', f'{QUALITY}/lots', expect=200)[1]['lots'][0]['workOrderId'] == order
        assert r.call('GET', f'{ORDERS}/{order}/quality', expect=200)[1]['counts'] == dict(awaitingOutcome=4, accepted=0, rejected=0, inRework=0, awaitingReinspection=1)
        assert r.call('GET', f'{ORDERS}/{order}', expect=200)[1]['status'] == 'CREATED'
        base.check('AC10-12/15 messaggio conservato con Qualità ferma e riavvio di JVM, PostgreSQL e RabbitMQ: stesso stato, rilavorazione applicata una volta')
        for s in ('production', 'quality'):
            assert r.outbox(s, 'published_at IS NULL') == 0 and ' 500 ' not in '\n'.join(r.lines(s))
        assert all(r.depth(q + '.dlq') == 0 for q in CONSUMER)
        print('ALL QUALITY-EVENTS CHECKS PASSED su ' + platform.system() + ' ' + platform.release() + '; GUI Postman e interfaccia di gestione non eseguite da questo runner.', flush=True)
    finally:
        r.close()


if __name__ == '__main__':
    main()
