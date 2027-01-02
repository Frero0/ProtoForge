#!/usr/bin/env python3
"""TSK-16 with the real JARs of Production, Quality and Inventory, RabbitMQ and a disposable PostgreSQL.
Requires Docker, Java 25, the three JARs built, Python cryptography and jsonschema. No existing volume or stack is used.
Runs every scenario of contracts/work-order-specification: the steps, the bodies and the limits come from the dataset.

How the calls that reach Production are counted: Quality calls a relay of this runner, which passes every byte to the
real gRPC port and reads the frames of HTTP/2, the protocol under gRPC. A call is a stream opened by the client and
delivered to Production; it is waiting until one of the two sides closes it. The relay changes nothing.

Works with Docker Desktop too: only ports published on 127.0.0.1 are used, never the address of a container.
"""
import argparse
import concurrent.futures as futures
import importlib.util
import json
from pathlib import Path
import platform
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('events', ROOT / 'tools/testing/quality-events-distributed.py')
events = importlib.util.module_from_spec(spec); spec.loader.exec_module(events)
base = events.base; until = events.until


def load(path): return json.loads((ROOT / path).read_text(encoding='utf-8'))


CONTRACT = 'contracts/work-order-specification'
DATA = load(CONTRACT + '/work-order-specification-demo-data.json')
API = load(CONTRACT + '/work-order-specification-v1.openapi.json')
EVENTS = load('contracts/events/events-demo-data.json')
ROUTE = events.QUALITY + '/work-orders/{}/specification'
# Which row of statusMapping describes each fault: the category expected in the log of Quality comes from there.
CAUSE = {'production-stopped': 'unavailable', 'production-slow': 'deadline', 'production-database-down': 'unavailable',
         'token-refused-by-production': 'token-refused'}
CATEGORY = re.compile(r'Specifica non disponibile: ([A-Z]+) commessa (\S+)')
READS = 25                  # AC16-12 asks for at least 20, more than the 10 database connections of Quality
INSPECTION_SECONDS = 2      # AC16-12
PREFACE = b'PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n'


class Relay:
    """Between Quality and the gRPC port of Production: passes everything on and follows the calls."""
    def __init__(self, port):
        self.port = port; self.lock = threading.Lock(); self.calls = 0; self.waiting = set(); self.connections = []
        self.server = socket.create_server(('127.0.0.1', 0)); self.address = '127.0.0.1:' + str(self.server.getsockname()[1])
        threading.Thread(target=self.accept, daemon=True).start()

    def accept(self):
        while True:
            try: client = self.server.accept()[0]
            except OSError: return
            try: production = socket.create_connection(('127.0.0.1', self.port), timeout=5)
            except OSError: client.close(); continue
            production.settimeout(None)
            with self.lock: self.connections.append((client, production)); connection = len(self.connections)
            for source, target, asks in ((client, production, True), (production, client, False)):
                threading.Thread(target=self.carry, args=(connection, source, target, asks), daemon=True).start()

    def carry(self, connection, source, target, asks):
        data = b''; skip = len(PREFACE) if asks else 0
        try:
            while chunk := source.recv(65536):
                target.sendall(chunk)
                data += chunk
                if skip:
                    if len(data) < skip: continue
                    assert data.startswith(PREFACE), 'non è HTTP/2'
                    data = data[skip:]; skip = 0
                # A frame: length (3 bytes), type, flags, stream (4 bytes), then the content, which is not read.
                while len(data) >= 9 and len(data) >= 9 + int.from_bytes(data[:3], 'big'):
                    self.frame(connection, asks, data[3], data[4], int.from_bytes(data[5:9], 'big') & 0x7fffffff)
                    data = data[9 + int.from_bytes(data[:3], 'big'):]
        except OSError: pass
        finally:
            with self.lock: self.waiting = {w for w in self.waiting if w[0] != connection}
            for s in (source, target):
                try: s.shutdown(socket.SHUT_RDWR)
                except OSError: pass
                s.close()

    def frame(self, connection, asks, kind, flags, stream):
        with self.lock:
            if asks and kind == 1: self.calls += 1; self.waiting.add((connection, stream))
            # The answer is over (END_STREAM, on headers or data) or one of the two sides gives up (RST_STREAM).
            elif kind == 3 or not asks and kind in (0, 1) and flags & 1: self.waiting.discard((connection, stream))

    def close(self): self.server.close()


class Rig(events.Rig):
    def __init__(self, quality_jar=None):
        self.tokens = set()
        super().__init__()
        self.quality_jar = quality_jar; self.answers = []
        issue = self.identity.token
        def remembered(*args, **claims):
            token = issue(*args, **claims); self.tokens.add(token); return token
        self.identity.token = remembered
        self.tokens |= {self.human, self.service, self.reader, self.inspector}
        self.grpc = int(self.env['PRODUCTION_GRPC_PORT']); self.relay = Relay(self.grpc)
        self.env['PRODUCTION_GRPC_TARGET'] = self.relay.address
        # The audiences that the frontend token has in the realms.
        self.person = self.identity.token('quality', aud=['protoforge-production', 'protoforge-quality'])

    def arrived(self, before, expected):
        """Calls arrived since then. The relay counts just after the delivery: a call may be read an instant later."""
        deadline = time.monotonic() + 1
        while self.relay.calls - before < expected and time.monotonic() < deadline: time.sleep(.01)
        assert self.relay.calls - before == expected, f'chiamate arrivate a Produzione: {self.relay.calls - before}, attese {expected}'

    def ask(self, order, token=None):
        """One reading of the specification: status, value and seconds. The answer is kept for the search of the tokens."""
        request = urllib.request.Request(self.q + ROUTE.format(order), headers={'Authorization': 'Bearer ' + (token or self.person)})
        started = time.monotonic()
        try: response = urllib.request.urlopen(request, timeout=18)
        except urllib.error.HTTPError as e: response = e
        with response: raw = response.read(); status = response.status; headers = str(response.headers)
        seconds = time.monotonic() - started
        self.answers.append(headers.encode('utf-8') + raw)
        value = json.loads(raw.decode('utf-8'))
        answers = API['paths'][ROUTE.format('{orderId}')]['get']['responses']
        assert str(status) in answers and status not in (401, 403), (status, value)
        media = 'application/json' if status == 200 else 'application/problem+json'
        assert media in headers, headers
        Draft202012Validator(dict(answers[str(status)]['content'][media]['schema'], components=API['components']), format_checker=FormatChecker()).validate(value)
        return status, value, seconds

    def database(self, s, available):
        """The database of one service becomes unreachable: the other, on the same server, goes on working."""
        self.sql('postgres', f'ALTER DATABASE {s} ALLOW_CONNECTIONS {str(available).lower()};')
        if not available: self.sql('postgres', f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='{s}';")
        else: until(f'database di {s} di nuovo in uso', lambda: self.call('GET', events.QUALITY + '/lots' if s == 'quality' else events.ORDERS + '/' + base.uid())[0] in (200, 404), 30)

    def close(self):
        super().close(); self.relay.close()


class Scenario(events.Scenario):
    """The steps of the dataset. Orders, reservations and completions are those of the events runner."""
    def __init__(self, r, scenario):
        super().__init__(r, scenario)
        self.failures = 0; self.recovery = None; self.slowest = 0; self.lines = len(r.lines('quality'))
        if 'lotto aperto' in scenario['setup']:
            for alias in self.orders: self.open(alias)

    def open(self, alias):
        steps = next(found for s in EVENTS['scenarios'] if (found := [x for x in s['steps'] if x['action'] == 'completeOperation' and x['order'] == alias]))
        order = self.orders[alias]
        for step in steps:
            operation = f"{events.ORDERS}/{order}/work-plan/operations/{step['sequence']}"
            self.r.call('PUT', operation + '/assignment', dict(machineId=step['machineId'], operatorId=step['operatorId']), 200)
            self.r.call('POST', operation + '/completion', {}, 200)
        until('lotto aperto', lambda: self.r.call('GET', f'{events.QUALITY}/work-orders/{order}/lot')[0] == 200)

    def step(self, index, step):
        r = self.r; action = step['action']; expect = step.get('expect', {})
        if action == 'openLot': return self.open(step['order'])
        if action == 'startService':
            r.start(step['service']); self.healthy = time.monotonic(); return
        if action == 'health': return base.http(r.q, '/health', expect=expect['http'])
        if action == 'inspect': return self.inspect(step)
        assert action == 'getSpecification', action
        order = step.get('orderId') or self.orders[step['order']]
        calls = r.relay.calls
        if 'withinSeconds' in step:
            # Each attempt is a «Riprova»: the limit counts from when Production is healthy.
            while True:
                status, value, seconds = r.ask(order)
                self.recovery = time.monotonic() - self.healthy
                if status == expect['http'] or self.recovery > step['withinSeconds']: break
                self.failures += 1; time.sleep(.2)
            assert self.recovery <= step['withinSeconds'], f'non riuscita entro {step["withinSeconds"]} s'
        else: status, value, seconds = r.ask(order, getattr(self, 'token', None))
        assert (status, value.get('code')) == (expect['http'], expect.get('code')), (status, value)
        if 'maxSeconds' in expect:
            self.slowest = max(self.slowest, seconds); assert seconds <= expect['maxSeconds'], f'{seconds:.1f} s'
        if 'productionCalls' in expect: r.arrived(calls, expect['productionCalls'])
        if value.get('code') == 'SPECIFICATION_UNAVAILABLE': self.failures += 1
        if status == 200: self.same(order, value, DATA['examples'][expect['body']])

    def same(self, order, value, example):
        """Character by character: the example of the dataset and what Production shows to the role production."""
        assert value == dict(example, workOrderId=order), value
        s = self.r.call('GET', f'{events.ORDERS}/{order}', expect=200)[1]['specification']
        assert value == dict(workOrderId=order, specificationId=s['id'], specificationRevision=s['revision'], title=s['title'],
                             materialCode=s['materialCode'], tolerances=s['tolerances']), (value, s)

    def inspect(self, step):
        started = time.monotonic()
        self.r.call('PUT', self.path(step), step['body'], step['expect']['http'])
        return time.monotonic() - started

    def logged(self):
        """One line for each reading that failed because of Production, with the category of statusMapping."""
        wanted = next(c['logCategory'] for c in DATA['statusMapping']['cases'] if c['id'] == CAUSE[self.id]) if self.id in CAUSE else None
        order = self.orders['PF026']
        found = [m.groups() for line in self.r.lines('quality')[self.lines:] if (m := CATEGORY.search(line))]
        assert found == [(wanted, order)] * self.failures and bool(wanted) == bool(found), (wanted, self.failures, found)
        return wanted


def tokens_in(tokens, content):
    """True if a token is there, whole or in part. The first part of a token, equal for all, is one of the pieces. Of the
    others every run of 24 characters is looked for: a token cut anywhere, 47 characters long or more, is found."""
    pieces = set()
    for token in tokens:
        for part in token.split('.'): pieces |= {part[i:i + 24] for i in range(0, max(len(part) - 23, 1), 24)}
    return any(p.encode('ascii') in content for p in pieces)


def search_tokens(r):
    """AC16-13. Says where a token is, never which."""
    # The search itself works: it finds a whole token, one without signature and one cut at both ends.
    example = sorted(r.tokens)[0]
    for leak in (example, example.rsplit('.', 1)[0], example[70:125], example[-60:-5]): assert tokens_in(r.tokens, ('x ' + leak + ' y').encode()), 'ricerca dei token'
    assert not tokens_in(r.tokens, b'nessun token qui')
    for name in (r.container, r.broker):
        done = subprocess.run(['docker', 'logs', name], capture_output=True, check=True)
        (r.tmp / (name + '.log')).write_bytes(done.stdout + done.stderr)
    files = [p for folder in (r.tmp, ROOT / 'contracts') for p in folder.rglob('*') if p.is_file()]
    assert sum(p.parent.name == 'pacts' for p in files) >= 1 and sum(p.suffix == '.log' for p in files) >= 8, 'file attesi'
    dirty = [p.name for p in files if tokens_in(r.tokens, p.read_bytes())]
    dirty += ['risposta di Qualità'] if any(tokens_in(r.tokens, a) for a in r.answers) else []
    assert not dirty, 'token trovato in: ' + ', '.join(dirty)
    return len(files), len(r.answers)


def slow(r, scenario):
    """Production receives and does not answer: a lock keeps its table and, for this scenario only, it waits without limits."""
    normal = dict(r.env)
    r.env.update(PRODUCTION_DB_URL=r.env['PRODUCTION_DB_URL'].split('?')[0], SPRING_DATASOURCE_HIKARI_CONNECTIONINITSQL='SELECT 1',
                 SPRING_DATASOURCE_HIKARI_MAXIMUMPOOLSIZE=str(READS + 15))
    r.stop('production'); r.start('production')
    s = Scenario(r, scenario); order = s.orders['PF026']
    first, inspection = scenario['steps']; limit = first['expect']['maxSeconds']
    lock = r.lock('production', 'LOCK TABLE work_orders IN ACCESS EXCLUSIVE MODE;')
    def held(): return int(r.sql('postgres', "SELECT count(*) FROM pg_stat_activity WHERE datname='production' AND wait_event_type='Lock';").stdout)
    try:
        s.step(0, first)
        until('lettura abbandonata', lambda: not r.relay.waiting)
        calls = r.relay.calls; already = held()
        with futures.ThreadPoolExecutor(READS) as pool:
            reads = [pool.submit(r.ask, order) for _ in range(READS)]
            until(f'{READS} letture arrivate a Produzione', lambda: len(r.relay.waiting) == READS, 3)
            seconds = s.inspect(inspection)
            # After the answer to the inspection: these readings were waiting for the whole of it.
            after = len(r.relay.waiting); done = sum(f.done() for f in reads); stuck = held() - already
            results = [f.result() for f in reads]
        assert after == READS and not done, f'letture in attesa dopo la verifica: {after}, concluse: {done}'
        assert stuck >= READS, f'letture ferme sul database di Produzione: {stuck}'
        assert seconds <= INSPECTION_SECONDS, f'verifica registrata in {seconds:.1f} s'
        assert all((status, value['code']) == (first['expect']['http'], first['expect']['code']) for status, value, _ in results), results
        s.slowest = max(s.slowest, *(t for _, _, t in results)); assert s.slowest <= limit, f'{s.slowest:.1f} s'
        r.arrived(calls, READS)
        s.failures += READS
    finally: r.unlock(lock)
    category = s.logged()
    r.env = normal; r.stop('production'); r.start('production')
    base.check(f"{s.id}: Produzione riceve e non risponde, 503 entro {s.slowest:.2f} s (massimo {limit}), una chiamata per lettura, {category} nel log")
    base.check(f'AC16-12: verifica registrata in {seconds * 1000:.0f} ms (massimo {INSPECTION_SECONDS} s) con {after} letture ancora in attesa subito dopo, viste sul collegamento e sul database di Produzione')


def stopped(r, scenario):
    """Quality starts with Production off and calls its port directly: the refused connections are the real ones."""
    s = Scenario(r, scenario); r.quiet()
    r.stop('quality'); r.stop('production')
    with socket.socket() as probe: assert probe.connect_ex(('127.0.0.1', r.grpc)) != 0, 'Produzione dovrebbe essere spenta'
    r.env['PRODUCTION_GRPC_TARGET'] = '127.0.0.1:' + str(r.grpc)
    r.start('quality', jar=r.quality_jar); s.lines = 0; process = r.processes['quality']
    s.run()
    assert r.processes['quality'] is process and process.poll() is None, 'Qualità riavviata'
    category = s.logged()
    limit = next(x['withinSeconds'] for x in scenario['steps'] if 'withinSeconds' in x)
    base.check(f'{s.id}: Qualità avviata e sana con Produzione spenta, verifica registrata, {category} nel log; lettura riuscita {s.recovery:.2f} s dopo che Produzione è sana (massimo {limit}), stesso processo di Qualità')


def main():
    parser = argparse.ArgumentParser(description='Specifica della commessa con processi reali (TSK-16)')
    parser.add_argument('--jar-qualita', type=Path, metavar='FILE', help='un altro JAR di Qualità, per provare che un difetto fa fallire il runner')
    jar = parser.parse_args().jar_qualita
    if jar and not jar.is_file(): parser.error('JAR non trovato')
    r = Rig(jar.resolve() if jar else None); started = time.monotonic()
    print('Evidence logs:', r.tmp, flush=True)
    faults = {s['id']: s for s in DATA['faultScenarios']}
    try:
        r.start_broker(); r.start_db(); r.start('production'); r.provision(); r.start('inventory', seed=True); r.start('quality', jar=r.quality_jar)
        for scenario in DATA['scenarios']:
            events.isolate(r); s = Scenario(r, scenario); s.run(); s.logged()
            base.check(f"{s.id}: {len(s.steps)} passi, uguale carattere per carattere al dataset e alla lettura REST di production, chiamate contate")
        refused = r.identity.token('quality', aud='protoforge-quality')
        for name, prepare, restore in (
                ('token-refused-by-production', lambda s: setattr(s, 'token', refused), lambda: None),
                ('production-database-down', lambda s: r.database('production', False), lambda: r.database('production', True)),
                ('quality-database-down', lambda s: r.database('quality', False), lambda: r.database('quality', True))):
            events.isolate(r)
            # The setup of quality-database-down does not name the order: its step does.
            scenario = faults.pop(name); s = Scenario(r, dict(scenario, setup=scenario['setup'] + ' PF026'))
            prepare(s)
            try: s.run()
            finally: restore()
            base.check(f"{name}: {len(s.steps)} passi, {scenario['steps'][0]['expect']['code']}, {s.logged() or 'nessuna categoria'} nel log")
        events.isolate(r); slow(r, faults.pop('production-slow'))
        events.isolate(r); stopped(r, faults.pop('production-stopped'))
        assert not faults, 'scenari non eseguiti: ' + ', '.join(faults)
        r.quiet()
        for s in ('production', 'inventory', 'quality'): r.stop(s)
        files, answers = search_tokens(r)
        base.check(f'AC16-13: nessuno dei {len(r.tokens)} token usati, intero o in parte, in {files} file fra log, evidenze, contratti e file Pact, né in {answers} risposte di Qualità')
        print(f'ALL WORK-ORDER-SPECIFICATION CHECKS PASSED su {platform.system()} {platform.release()} in {time.monotonic() - started:.0f} s; container ricreato e stack completo non provati da questo runner.', flush=True)
    finally:
        r.close()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
