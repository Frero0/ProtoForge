#!/usr/bin/env python3
"""TSK-09 with real Inventory, real Maintenance for the stopped machine, RabbitMQ and a disposable PostgreSQL, reusing the TSK-12 rig.
Requires Docker, Java 25, the three JARs built, Python cryptography and jsonschema. No existing volume is used.
Runs the dataset scenarios with real stock, validates every planning response against the OpenAPI,
races assignment against release, restarts JVMs and PostgreSQL and compares the packaged dataset with its source.
"""
import hashlib
import importlib.util
import json
from pathlib import Path
import platform
import subprocess
import time
import uuid
import zipfile
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('machine_events', ROOT / 'tools/testing/machine-events-distributed.py')
machines = importlib.util.module_from_spec(spec); spec.loader.exec_module(machines)
base = machines.base
SOURCE = ROOT / 'contracts/work-planning/work-planning-demo-data.json'
DATA = json.loads(SOURCE.read_text())
API = json.loads((ROOT / 'contracts/work-planning/work-planning-v1.openapi.json').read_text())
ORDERS = base.PROD
EXAMPLES = json.loads((ROOT / 'contracts/production/work-orders-demo-data.json').read_text())['examples']


def template(path):
    parts = path.split('/')
    if path == '/api/production/resources': return path
    if len(parts) == 6 and parts[5] == 'work-plan': return ORDERS + '/{orderId}/work-plan'
    if len(parts) == 9 and parts[5] == 'work-plan': return ORDERS + '/{orderId}/work-plan/operations/{sequence}/' + parts[8]
    return None


def call(r, method, path, body=None, expect=None, token=None):
    status, value, _ = base.http(r.p, path, method, body, token or r.human, expect)
    t = template(path)
    if t and status not in (401, 403):
        responses = API['paths'][t][method.lower()]['responses']
        assert str(status) in responses, (method, path, status, value)
        media = 'application/json' if status < 400 else 'application/problem+json'
        schema = dict(responses[str(status)]['content'][media]['schema'], components=API['components'])
        Draft202012Validator(schema, format_checker=FormatChecker()).validate(value)
    return status, value


class Scenario:
    def __init__(self, r):
        self.r = r; self.orders = {}; self.requests = {}; self.steps = {}; self.saved = {}

    def order(self, request):
        if isinstance(request, str):
            request = EXAMPLES['secondCreate' if request.endswith('secondCreate') else 'create']
        return self.r.order(request['quantity'])

    def run(self, step):
        r = self.r; action = step['action']; alias = step.get('order', step.get('alias')); expect = step.get('expect', {})
        label = f"{step.get('n', 'setup')} {action}"
        order = self.orders.get(alias)
        if action == 'createWorkOrder':
            self.orders[alias] = self.order(step['request']); return
        if action == 'reserveMaterials':
            status, value, _ = r.reserve(order['id'])
            if expect['status'] == 'RESERVED': assert status == 201 and value['status'] == 'RESERVED', (label, value)
            else: assert status == 409 and value['code'] == expect['reasonCode'] and value['decision']['status'] == 'REJECTED', (label, value)
            self.requests[alias] = value['requestId']; return
        if action == 'recordStoppage':
            # Since TSK-12 a machine is stopped only by Maintenance: Production knows it from the event.
            assert r.call('PUT', f"{machines.MACHINES}/{step['machineId']}/stoppages/{step['number']}", step['body'])[0] == expect['http'], label
            machines.until('fermo ricevuto da Produzione', lambda: r.availability(step['machineId']) == 'STOPPED'); return
        calls = len(r.proxy.calls); before = plan_rows(r)
        if action == 'releaseReservation':
            status, value, _ = r.action(order['id'], self.requests[alias], 'release')
        elif action == 'getWorkOrder': status, value = call(r, 'GET', ORDERS + '/' + order['id'])
        elif action == 'getPlan': status, value = call(r, 'GET', ORDERS + '/' + order['id'] + '/work-plan')
        elif action == 'getResources': status, value = call(r, 'GET', '/api/production/resources')
        elif action == 'assign': status, value = call(r, 'PUT', f"{ORDERS}/{order['id']}/work-plan/operations/{step['sequence']}/assignment", step['body'])
        elif action == 'complete': status, value = call(r, 'POST', f"{ORDERS}/{order['id']}/work-plan/operations/{step['sequence']}/completion", {})
        else: raise AssertionError(label)
        assert status == expect['http'], (label, status, value)
        self.steps[step['n']] = value
        for key in ('code', 'status', 'version', 'materialsReserved', 'nextSequence'):
            if key in expect: assert value[key] == expect[key], (label, key, value)
        if 'assignments' in expect: assert len(value['assignments']) == expect['assignments'], (label, value)
        if 'completionMachine' in expect: assert value['completion']['machineId'] == expect['completionMachine'], (label, value)
        if 'sameAsStep' in expect: assert value == self.steps[expect['sameAsStep']], (label, value)
        if 'operations' in expect:
            assert [{k: o[k] for k in ('sequence', 'code', 'status', 'version')} for o in value['operations']] == expect['operations'], (label, value)
        for kind in ('machine', 'operator'):
            for resource, wanted in expect.get(kind + 'Assignment', {}).items():
                actual = next(x for x in value[kind + 's'] if x['id'] == resource)['currentAssignment']
                holder = self.orders[wanted[0]] if wanted else None
                assert actual == (dict(workOrderId=holder['id'], workOrderCode=holder['code'], sequence=wanted[1]) if wanted else None), (label, resource, actual)
        if 'workOrderStatus' in expect: assert value['status'] == expect['workOrderStatus']
        if 'saveAs' in expect: self.saved[expect['saveAs']] = value
        if 'equalsSaved' in expect: assert value == self.saved[expect['equalsSaved']], label
        if 'attemptStatus' in expect: assert r.attempt(order['id'], self.requests[alias])['status'] == expect['attemptStatus'], label
        for material, available in expect.get('stock', {}).items():
            assert r.stock(material)['available'] == available, (label, material, r.stock(material))
        # Planning commands and the blocked release never call Inventory; reads and refusals write nothing.
        if not (action == 'releaseReservation' and status == 200): assert len(r.proxy.calls) == calls, (label, r.proxy.calls[calls:])
        if action.startswith('get') or status >= 400: assert plan_rows(r) == before, label


def plan_rows(r):
    return r.sql('production', "SELECT p.*, (SELECT string_agg(a::text, ';' ORDER BY a.operation_version) FROM work_plan_assignments a "
                 "WHERE a.work_order_id=p.work_order_id AND a.sequence=p.sequence), (SELECT c::text FROM work_plan_completions c "
                 "WHERE c.work_order_id=p.work_order_id AND c.sequence=p.sequence) FROM work_plan_operations p ORDER BY 1,2;").stdout


def isolate(r, scenario=None):
    """Back to the initial stock: plan rows removed in the disposable database, then active reservations released."""
    r.quiet()
    r.sql('maintenance', 'TRUNCATE outbox_events, stoppages, machines;')
    r.sql('production', 'DELETE FROM work_plan_completions; DELETE FROM work_plan_assignments; DELETE FROM work_plan_operations; DELETE FROM machine_states;')
    for line in r.sql('production', "SELECT work_order_id, id FROM material_attempts WHERE status='RESERVED';").stdout.split():
        order, request = line.split('|'); r.action(order, request, 'release', 200)
    assert [r.stock(c)['available'] for c in ('MAT-DEMO-AL', 'MAT-DEMO-ST', 'MAT-DEMO-AUX')] == ['30.000', '10.000', '10.000']


def main():
    r = machines.Rig()
    print('Evidence logs:', r.tmp, flush=True)
    try:
        r.start_broker(); r.start_db(); r.start('production'); r.provision(); r.start('inventory', seed=True); r.start('maintenance')
        with zipfile.ZipFile(ROOT / 'backend/services/production/target/production-0.0.1-SNAPSHOT.jar') as jar:
            packaged = jar.read('BOOT-INF/classes/demo/work-planning-demo-data.json')
        assert hashlib.sha256(packaged).hexdigest() == hashlib.sha256(SOURCE.read_bytes()).hexdigest()
        assert r.sql('production', 'SELECT count(*) FROM work_plan_operations;').stdout.strip() == '0'
        assert r.sql('production', "SELECT count(*) FROM flyway_schema_history WHERE success AND version='3';").stdout.strip() == '1'
        base.check('AC09-15 JAR con il dataset identico alla fonte (SHA-256 %s); V3 applicata, nessuna anagrafica nel database' % hashlib.sha256(packaged).hexdigest()[:12])
        for scenario in DATA['scenarios']:
            isolate(r)
            s = Scenario(r)
            for step in scenario['setup'] + scenario['steps']: s.run(step)
            base.check('%s %s: %d passi con Magazzino reale e risposte conformi all\'OpenAPI' % ('/'.join(scenario['criteria']), scenario['id'], len(scenario['steps'])))
        # Assignment against release: real Inventory, one winner, never an assigned operation with a released reservation.
        outcomes = set()
        for _ in range(4):
            isolate(r)
            order = r.order(); rid = r.reserve(order['id'], expect=201)[1]['requestId']
            body = dict(machineId='MC-SAW-01', operatorId='OP-02')
            results = r.parallel([lambda: call(r, 'PUT', f"{ORDERS}/{order['id']}/work-plan/operations/1/assignment", body),
                                  lambda: r.action(order['id'], rid, 'release')[:2]])
            (a, av), (rel, rv) = results
            if a == 200:
                assert rel == 409 and rv['code'] == 'RESERVATION_IN_USE' and r.attempt(order['id'], rid)['status'] == 'RESERVED'
                assert r.stock('MAT-DEMO-AL')['available'] == '10.000'
            else:
                assert a == 409 and av['code'] == 'MATERIALS_NOT_RESERVED' and rel == 200 and rv['status'] == 'RELEASED'
                assert r.stock('MAT-DEMO-AL')['available'] == '30.000'
            assert r.sql('production', "SELECT count(*) FROM work_plan_operations p JOIN material_attempts m ON m.work_order_id=p.work_order_id "
                         "WHERE p.status='ASSIGNED' AND m.status IN ('RELEASED','RELEASE_PENDING');").stdout.strip() == '0'
            outcomes.add((a, rel))
        base.check('AC09-11 gara assegnazione/rilascio con Magazzino reale: esiti %s, invariante rispettato' % sorted(outcomes))
        # Restart of both JVMs and of PostgreSQL itself: plan, history, completion and resources are read back identical.
        isolate(r)
        order = r.order(); rid = r.reserve(order['id'], expect=201)[1]['requestId']
        path = f"{ORDERS}/{order['id']}/work-plan/operations/"
        call(r, 'PUT', path + '1/assignment', dict(machineId='MC-SAW-01', operatorId='OP-02'), 200)
        call(r, 'PUT', path + '1/assignment', dict(machineId='MC-SAW-02', operatorId='OP-02'), 200)
        completed = call(r, 'POST', path + '1/completion', {}, 200)[1]
        call(r, 'PUT', path + '2/assignment', dict(machineId='MC-DRL-01', operatorId='OP-01'), 200)
        snapshot = lambda: (call(r, 'GET', ORDERS + '/' + order['id'] + '/work-plan', expect=200)[1], call(r, 'GET', '/api/production/resources', expect=200)[1],
                            r.attempt(order['id'], rid), [r.stock(c) for c in ('MAT-DEMO-AL', 'MAT-DEMO-AUX')])
        before = snapshot()
        for name in ('maintenance', 'production', 'inventory'): r.stop(name)
        subprocess.run(['docker', 'restart', r.container], check=True, capture_output=True)
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline and r.sql('production', 'SELECT 1;', check=False).returncode != 0: time.sleep(.1)
        r.bind_port(); r.start('inventory'); r.start('production')
        assert snapshot() == before
        calls = len(r.proxy.calls)
        assert call(r, 'POST', path + '1/completion', {}, 200)[1] == completed
        assert r.sql('production', "SELECT count(*) FROM work_plan_completions WHERE work_order_id='%s';" % order['id']).stdout.strip() == '1'
        assert r.action(order['id'], rid, 'release', 409)[1]['code'] == 'RESERVATION_IN_USE' and len(r.proxy.calls) == calls
        base.check('AC09-09/15 riavvio di JVM e PostgreSQL: piano, storico, completamento e giacenze identici; replay del completamento senza nuova scrittura')
        print('ALL WORK-PLANNING CHECKS PASSED su ' + platform.system() + ' ' + platform.release() + '; GUI Postman non eseguita da questo runner.', flush=True)
    finally:
        r.close()


if __name__ == '__main__':
    main()
