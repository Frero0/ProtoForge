#!/usr/bin/env python3
"""TSK-12 with two real JVMs, Maintenance and Production, RabbitMQ and a disposable PostgreSQL, reusing the TSK-10 rig.
Requires Docker, Java 25, the two JARs built, Python cryptography and jsonschema. No existing volume is used.
Runs every scenario of contracts/events/machine-events-demo-data.json with the relay and the listener of the services at
work, validates each response against its OpenAPI, kills processes in the failure windows and restarts everything.
Inventory and Quality are not started: the reservation of the materials is written in the disposable database.
"""
import importlib.util
import json
from pathlib import Path
import platform
import subprocess
import time
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('quality_events', ROOT / 'tools/testing/quality-events-distributed.py')
events = importlib.util.module_from_spec(spec); spec.loader.exec_module(events)
base, until, load = events.base, events.until, events.load

DATA = load('contracts/events/machine-events-demo-data.json')
events.APIS += [load('contracts/maintenance/maintenance-v1.openapi.json'), load('contracts/machine-stoppages/machine-stoppages-v1.openapi.json')]
ORDERS, MACHINES, STOPPAGES, RESOURCES = base.PROD, '/api/maintenance/machines', '/api/production/machine-stoppages', '/api/production/resources'
QUEUE = 'production.maintenance-events'
STOPPED, RESTORED = 'maintenance.machine-stopped', 'maintenance.machine-restored'
SCHEMA = {STOPPED: 'MachineStoppedEvent', RESTORED: 'MachineRestoredEvent'}
REPORT = dict(reason='BREAKDOWN', description='solo in Manutenzione')
REPAIR = dict(workPerformed='solo in Manutenzione')


class Rig(events.Rig):
    """Production and Maintenance, each with its own database, and a broker with the versioned definitions."""
    def __init__(self):
        super().__init__()
        self.ports['maintenance'] = base.free_port(); self.m = 'http://127.0.0.1:' + str(self.ports['maintenance'])
        self.env.update(MAINTENANCE_PORT=str(self.ports['maintenance']), MAINTENANCE_DB_PASSWORD='maintenance-local-only')
        self.technician = self.identity.token('maintenance', aud='protoforge-maintenance')
    def start_db(self):
        super().start_db()
        # As on an existing volume: the script of Maintenance runs on a server that already has the other databases.
        with open(ROOT / 'infra/postgres/40-maintenance.sh') as script:
            subprocess.run(['docker', 'exec', '-i', '-e', 'MAINTENANCE_DB_NAME=maintenance', '-e', 'MAINTENANCE_DB_USER=maintenance_app',
                            '-e', 'MAINTENANCE_DB_PASSWORD=maintenance-local-only', self.container, 'bash', '-s'], stdin=script, check=True, capture_output=True)
    def bind_port(self):
        super().bind_port()
        self.env['MAINTENANCE_DB_URL'] = self.env['PRODUCTION_DB_URL'].replace('/production?', '/maintenance?')
    def start(self, s, seed=False, jar=None):
        if s != 'maintenance': return super().start(s, seed, jar)
        # The base rig checks the health of any service other than Production at the address of the second one.
        other, self.i = self.i, self.m
        try: super().start(s)
        finally: self.i = other

    def call(self, method, path, body=None, expect=None, token=None):
        if not path.startswith(MACHINES): return super().call(method, path, body, expect, token)
        status, value, _ = base.http(self.m, path, method, body, token or self.technician, expect)
        events.conforms(method, path, status, value)
        return status, value
    def stop_machine(self, machine, number, expect=201): return self.call('PUT', f'{MACHINES}/{machine}/stoppages/{number}', REPORT, expect)[1]
    def restore_machine(self, machine, number, expect=201): return self.call('PUT', f'{MACHINES}/{machine}/stoppages/{number}/restoration', REPAIR, expect)[1]
    def availability(self, machine):
        return next(m for m in self.call('GET', RESOURCES, expect=200)[1]['machines'] if m['id'] == machine)['availability']

    def hold(self):
        """New rows of the outbox are not due: the steps decide when the relay finds them."""
        self.sql('maintenance', "CREATE FUNCTION test_hold() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.next_attempt_at = now() + interval '1 hour'; RETURN NEW; END $$; "
                 'CREATE TRIGGER test_hold BEFORE INSERT ON outbox_events FOR EACH ROW EXECUTE FUNCTION test_hold();')
    def free(self): self.sql('maintenance', 'DROP TRIGGER IF EXISTS test_hold ON outbox_events; DROP FUNCTION IF EXISTS test_hold();'); self.due()
    def due(self, where='true'): self.sql('maintenance', f"UPDATE outbox_events SET next_attempt_at = now() - interval '1 minute' WHERE published_at IS NULL AND {where};")
    def quiet(self):
        self.due()
        until('outbox pubblicate', lambda: self.outbox('maintenance', 'published_at IS NULL') + self.outbox('production', 'published_at IS NULL') == 0, 45)
        until('coda vuota', lambda: self.depth(QUEUE) == 0)
    def isolate(self):
        """Empty queues and tables, in the disposable databases."""
        self.quiet()
        for queue in (QUEUE + '.dlq', 'quality.production-events'): self.take(queue)
        self.sql('maintenance', 'TRUNCATE outbox_events, stoppages, machines;')
        self.sql('production', 'TRUNCATE machine_states, inbox_events, outbox_events, work_plan_completions, work_plan_assignments, work_plan_operations, work_orders CASCADE;')
        self.cursor['production'] = len(self.lines('production'))
    def reserved_order(self):
        order = self.call('POST', ORDERS, dict(events.EXAMPLES['create'], code=DATA['aliases']['PF026']['workOrderCode']), 201)[1]['id']
        self.sql('production', f"INSERT INTO material_demands VALUES ('{order}','{{}}'); INSERT INTO material_attempts VALUES (gen_random_uuid(),gen_random_uuid(),'{order}','RESERVED','{{\"status\":\"RESERVED\"}}');")
        return order


def production_database(r, available):
    """Only the database of Production becomes unreachable: Maintenance, on the same server, goes on working."""
    r.sql('postgres', f'ALTER DATABASE production ALLOW_CONNECTIONS {str(available).lower()};')
    if not available: r.sql('postgres', "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='production';")


class Scenario:
    def __init__(self, r, scenario): self.r = r; self.steps = scenario['steps']; self.id = scenario['id']; self.order = r.reserved_order(); self.published = set()

    def run(self):
        for index, step in enumerate(self.steps):
            try: self.step(index, step)
            except AssertionError as e: raise AssertionError(f"{self.id} passo {step['n']} {step['action']}: {e}") from e

    def step(self, index, step):
        r = self.r; action = step['action']; expect = step.get('expect', {}); body = step.get('body')
        operation = f"{ORDERS}/{self.order}/work-plan/operations/{step.get('sequence')}"
        machine = f"{MACHINES}/{step.get('machineId')}/stoppages/{step.get('number')}"
        if action == 'stopBroker': return r.stop_broker()
        if action == 'startBroker': return r.restart_broker()
        if action == 'publishFirst': return self.first(step, expect)
        if action == 'relay': return self.relay(index, step, expect)
        if action == 'consume': return self.consume(step, expect)
        if action in ('publishCopy', 'publishRaw'): return self.by_hand(step, expect)
        if action == 'getDlq': until('messaggi in DLQ', lambda: r.depth(step['queue']) == expect['messages']); return
        if action == 'republishFromDlq':
            message, = r.take(step['queue'])
            assert r.publish(message['properties']['headers']['x-death'][0]['routing-keys'][0], message['payload']); return
        rows = r.outbox('maintenance')
        status, value = {'recordStoppage': lambda: r.call('PUT', machine, body), 'recordRestoration': lambda: r.call('PUT', machine + '/restoration', body),
                         'assign': lambda: r.call('PUT', operation + '/assignment', body), 'completeOperation': lambda: r.call('POST', operation + '/completion', {}),
                         'getMachine': lambda: r.call('GET', RESOURCES), 'getOperation': lambda: r.call('GET', f'{ORDERS}/{self.order}/work-plan'),
                         'getMachineStoppages': lambda: r.call('GET', STOPPAGES)}[action]()
        assert status == expect['http'], (status, value)
        if action == 'getMachine': value = next(m for m in value['machines'] if m['id'] == step['machineId'])
        if action == 'getOperation': value = value['operations'][step['sequence'] - 1]
        for key in ('code', 'status', 'version', 'availability'):
            if key in expect: assert value[key] == expect[key], (key, value)
        if 'restored' in expect: assert (value['restoration'] is not None) is expect['restored'], value
        if 'outboxRowsAdded' in expect: assert r.outbox('maintenance') - rows == expect['outboxRowsAdded'], 'righe outbox'
        if 'currentAssignment' in expect: assert self.holder(value['currentAssignment']) == expect['currentAssignment'], value
        if 'machineStoppages' in expect:
            assert [dict(machineId=s['machineId'], affectedOperation=self.affected(s['affectedOperation'])) for s in value['machineStoppages']] == expect['machineStoppages'], value

    def holder(self, value): return value and dict(order='PF026' if value['workOrderId'] == self.order else '?', sequence=value['sequence'])
    def affected(self, value):
        return value and dict(self.holder(value), operationVersion=value['operationVersion'], operatorId=value['operatorId'], alternativeMachines=[m['machineId'] for m in value['alternativeMachines']])

    def sent(self, expected):
        """Events published since the last check, each one valid against the AsyncAPI and without the free texts."""
        bodies = [json.loads(l) for l in self.r.sql('maintenance', 'SELECT body FROM outbox_events WHERE published_at IS NOT NULL ORDER BY id').stdout.splitlines()]
        new = [b for b in bodies if b['eventId'] not in self.published]
        assert [b['eventType'] for b in new] == expected, new
        for b in new:
            self.published.add(b['eventId'])
            Draft202012Validator({'$ref': '#/components/schemas/' + SCHEMA[b['eventType']], 'components': events.EVENTS['components']}, format_checker=FormatChecker()).validate(b)
            assert not {'description', 'workPerformed'} & b['payload'].keys()

    def version(self, step): return 2 * step['stoppageNumber'] - (step['eventType'] == STOPPED)
    def first(self, step, expect):
        r = self.r; row = f"event_type='{step['eventType']}' AND aggregate_id='{step['machineId']}' AND aggregate_version={self.version(step)}"
        waiting = r.outbox('maintenance', 'published_at IS NULL')
        r.due(row)
        until('evento pubblicato', lambda: r.outbox('maintenance', row + ' AND published_at IS NOT NULL') == 1)
        assert r.outbox('maintenance', 'published_at IS NULL') == waiting - 1 > 0, 'gli altri attendono'
        self.sent(expect['published'])

    def relay(self, index, step, expect):
        r = self.r; unpublished = expect.get('unpublishedRows', 0)
        # The listener never stops: the failure of the next step has to be in place before the event leaves.
        if self.steps[index + 1].get('failedAttempts'): production_database(r, False)
        if step.get('fault') == 'stop-after-confirm':
            # The broker has confirmed and the transaction that marks the row is still open: the process dies there.
            # The trigger comes before the row is due: the relay, every 500 ms, could otherwise mark it in between.
            r.sql('maintenance', "CREATE FUNCTION test_mark() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(1.5); RETURN NEW; END $$; "
                  'CREATE TRIGGER test_mark BEFORE UPDATE OF published_at ON outbox_events FOR EACH ROW WHEN (NEW.published_at IS NOT NULL) EXECUTE FUNCTION test_mark();')
            r.due()
            sleeping = "SELECT count(*) FROM pg_stat_activity WHERE datname='maintenance' AND wait_event='PgSleep'"
            until('relay fermo dopo la conferma', lambda: r.sql('postgres', sleeping).stdout.strip() != '0')
            r.stop('maintenance', crash=True)
            until('transazione annullata', lambda: r.sql('postgres', "SELECT count(*) FROM pg_stat_activity WHERE usename='maintenance_app'").stdout.strip() == '0')
            assert r.outbox('maintenance', 'published_at IS NULL') == unpublished
            r.sql('maintenance', 'DROP TRIGGER test_mark ON outbox_events; DROP FUNCTION test_mark();')
            r.start('maintenance'); return
        r.due()
        if unpublished: return until('tentativo di pubblicazione', lambda: r.outbox('maintenance', 'published_at IS NULL AND attempts > 0') == unpublished)
        until('righe pubblicate', lambda: r.outbox('maintenance', 'published_at IS NULL') == 0, 45)
        self.sent(expect['published'])

    def consume(self, step, expect):
        r = self.r; failures = step.get('failedAttempts', 0); wanted = expect['results']
        if failures == 2:
            until('secondo tentativo fallito', lambda: any('tentativo 2:' in l for l in r.lines('production')[r.cursor['production']:])); production_database(r, True)
        def results():
            found = []
            for line in r.lines('production')[r.cursor['production']:]:
                if m := events.RESULT.search(line): found.append((m[1], None, int(m[2])))
                elif m := events.DEAD.search(line): found.append(('DEAD_LETTERED', m[1], int(m[2])))
            return found if len(found) >= len(wanted) else None
        until(f'risultati {wanted}', results)
        until('messaggi confermati', lambda: r.depth(step['queue']) == 0)
        found = results(); r.cursor['production'] = len(r.lines('production'))
        assert [f[0] for f in found] == wanted, found
        if 'reason' in expect: assert found[0][1] == expect['reason'], found
        if 'attempts' in expect: assert found[0][2] == expect['attempts'], found
        if failures == 3: production_database(r, True)
        # The pool replaces its broken connections in its own time: the next steps start once the reads answer again.
        if failures: until('letture di Produzione di nuovo disponibili', lambda: r.call('GET', STOPPAGES)[0] == 200, 30)

    def by_hand(self, step, expect):
        if step['action'] == 'publishRaw': key, payload = step['routingKey'], step['body']
        else:
            key = step['eventType']
            event = json.loads(self.r.sql('maintenance', f"SELECT body FROM outbox_events WHERE event_type='{key}' AND aggregate_id='{step['machineId']}' AND aggregate_version={self.version(step)}").stdout)
            for path, value in step.get('change', {}).items():
                *parents, field = path.split('.'); target = event
                for p in parents: target = target[p]
                target[field] = value
            payload = json.dumps(event)
        assert self.r.publish(key, payload) == bool(expect['routedTo'])


def main():
    r = Rig()
    print('Evidence logs:', r.tmp, flush=True)
    try:
        r.start_broker(); r.start_db(); r.start('production'); r.start('maintenance')
        for owner, foreign in (('production', 'maintenance'), ('maintenance', 'production'), ('maintenance', 'quality'), ('quality', 'maintenance')):
            assert r.sql(foreign, 'SELECT 1;', owner + '_app', owner + '-local-only', check=False).returncode != 0, (owner, foreign)
        for path, token in ((MACHINES, r.human), (STOPPAGES, r.technician)): assert r.call('GET', path, token=token)[0] == 401, path
        base.check('AC12-17 due servizi avviati con database propri: nessun ruolo si connette a quello di un altro, nessun token vale per entrambi')
        for scenario in DATA['scenarios']:
            r.isolate(); r.hold()
            started = time.monotonic(); Scenario(r, scenario).run(); r.free()
            base.check(f"{scenario['id']}: {len(scenario['steps'])} passi con servizi, relay e listener reali, {time.monotonic() - started:.1f} s")
        # SIGKILL after the commit of the stoppage and before any publication: the broker is down, so nothing has left.
        r.isolate(); r.stop_broker()
        r.stop_machine('MC-SAW-01', 1); r.stop('maintenance', crash=True)
        assert r.outbox('maintenance', 'published_at IS NULL') == 1 and r.availability('MC-SAW-01') == 'AVAILABLE'
        r.restart_broker(); r.start('maintenance')
        until('fermo in Produzione', lambda: r.availability('MC-SAW-01') == 'STOPPED', 45)
        r.stop_machine('MC-SAW-01', 1, 200); assert r.outbox('maintenance') == 1
        base.check("AC12-07 SIGKILL di Manutenzione fra commit e pubblicazione: al riavvio l'evento parte; la ripetizione del comando non ne aggiunge altri")
        # Production is down while the machine is restored and another one stops, then everything restarts, broker and database included.
        r.stop('production', crash=True)
        r.restore_machine('MC-SAW-01', 1); r.stop_machine('MC-CNC-02', 1)
        until('eventi in coda', lambda: r.outbox('maintenance', 'published_at IS NULL') == 0 and r.depth(QUEUE) == 2)
        before = r.call('GET', MACHINES, expect=200)[1]
        r.stop('maintenance')
        subprocess.run(['docker', 'restart', r.container], check=True, capture_output=True)
        r.stop_broker(); r.restart_broker()
        until('PostgreSQL', lambda: r.sql('production', 'SELECT 1;', check=False).returncode == 0)
        r.bind_port(); assert r.depth(QUEUE) == 2
        r.start('maintenance'); r.start('production')
        until('eventi applicati', lambda: (r.availability('MC-SAW-01'), r.availability('MC-CNC-02')) == ('AVAILABLE', 'STOPPED'))
        assert r.call('GET', MACHINES, expect=200)[1] == before
        assert [s['machineId'] for s in r.call('GET', STOPPAGES, expect=200)[1]['machineStoppages']] == ['MC-CNC-02']
        base.check('AC12-07 fermi registrati con Produzione spenta e riavvio di JVM, PostgreSQL e RabbitMQ: messaggi conservati, stesso stato nei due servizi')
        texts = r.sql('production', "SELECT count(*) FROM inbox_events i WHERE i::text LIKE '%solo in%'").stdout.strip() + ''.join(json.dumps(r.call('GET', p)[1]) for p in (RESOURCES, STOPPAGES))
        assert 'solo in Manutenzione' not in texts and texts[0] == '0'
        for s in ('production', 'maintenance'):
            assert r.outbox(s, 'published_at IS NULL') == 0 and ' 500 ' not in '\n'.join(r.lines(s))
        assert r.depth(QUEUE + '.dlq') == 0
        print('ALL MACHINE-EVENTS CHECKS PASSED su ' + platform.system() + ' ' + platform.release() + '; GUI Postman e interfaccia di gestione non eseguite da questo runner.', flush=True)
    finally:
        r.close()


if __name__ == '__main__':
    main()
