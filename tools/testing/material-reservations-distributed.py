#!/usr/bin/env python3
"""Two real JVMs and PostgreSQL; controlled network/identity faults in an isolated disposable database.
Requires Docker, Java 25, built JARs, Python cryptography and jsonschema. No existing volume is reset.
With --keycloak, the reserve/release path and the reread after restart use the real local Keycloak:
the Compose stack must be running and provisioned (infra/.env.inventory); the database stays disposable.
"""
import argparse
import base64
import concurrent.futures as futures
import copy
import importlib.util
from decimal import Decimal
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import platform
import socket
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zipfile
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from jsonschema import Draft202012Validator, FormatChecker

ROOT=Path(__file__).resolve().parents[2]
DATA=json.loads((ROOT/'contracts/material-reservations/material-reservations-demo-data.json').read_text())
API=json.loads((ROOT/'contracts/material-reservations/material-reservations-v1.openapi.json').read_text())
PROD='/api/production/work-orders'
INV='/api/inventory/reservation-requests'
SUBJECT='service-account-test'


def uid(): return str(uuid.uuid4())
def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0)); return s.getsockname()[1]
def b64(b): return base64.urlsafe_b64encode(b).rstrip(b'=').decode()
def schema(value,name):
    Draft202012Validator({'$ref':'#/components/schemas/'+name, 'components':API['components']},format_checker=FormatChecker()).validate(value)
def http(base,path,method='GET',body=None,token=None,expect=None,media='application/json',headers=None):
    h={'Content-Type':media,**(headers or {})}
    if token: h['Authorization']='Bearer '+token
    raw=body if isinstance(body,bytes) else json.dumps(body).encode() if body is not None else None
    req=urllib.request.Request(base+path,data=raw,headers=h,method=method)
    started=time.monotonic()
    try: res=urllib.request.urlopen(req,timeout=18)
    except urllib.error.HTTPError as e: res=e
    with res:
        raw=res.read(); value=json.loads(raw) if raw else None
        if expect is not None: assert res.status==expect,(method,path,res.status,value)
        if res.status in (400,404,409,415,422,503):
            assert res.headers['Content-Type'].startswith('application/problem+json'),value
            if path!=PROD and '/material-reservations' in path or path.startswith('/api/inventory'):
                schema(value,'PersistedRejectionProblem' if 'decision' in value else 'Problem')
        if res.status in (200,201,202) and path.startswith(INV):schema(value,'InventoryDecision')
        if res.status in (200,201,202) and '/material-reservations' in path:schema(value,'ProductionAttempt')
        if res.status in (201,202) and '/material-reservations' in path:assert res.headers['Location']==path.split('/material-reservations')[0]+'/material-reservations/'+value['requestId']
        return res.status,value,time.monotonic()-started


class Identity:
    def __init__(self):
        self.key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        n=self.key.public_key().public_numbers()
        self.jwk=dict(kty='RSA',kid='test',use='sig',alg='RS256',n=b64(n.n.to_bytes(256,'big')),e=b64(n.e.to_bytes(3,'big')))
        self.mode=None; self.entered=threading.Event(); self.resume=threading.Event()
        owner=self
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*a): pass
            def do_GET(self): self.respond(200,dict(keys=[owner.jwk]))
            def do_POST(self):
                self.rfile.read(int(self.headers.get('Content-Length',0)))
                mode=owner.mode
                if mode:
                    owner.entered.set()
                    if mode=='pause':owner.resume.wait(8)
                    elif mode=='timeout':time.sleep(4)
                    elif mode=='denied':return self.respond(401,dict(error='invalid_client'))
                self.respond(200,dict(access_token=owner.token('service'),expires_in=300))
            def respond(self,status,body):
                data=json.dumps(body).encode()
                try:self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
                except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass  # client gone during an intended fault (WinError 10053 on Windows)
        self.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        self.url='http://127.0.0.1:'+str(self.server.server_port)
        threading.Thread(target=self.server.serve_forever,daemon=True).start()
    def token(self,kind,**overrides):
        claims=dict(iss=self.url,sub=SUBJECT if kind=='service' else 'human',aud='protoforge-inventory' if kind in ('service','inventory') else 'protoforge-production',iat=int(time.time()),nbf=int(time.time())-1,exp=int(time.time())+600)
        if kind=='service':claims.update(azp='protoforge-production-service',resource_access={'protoforge-inventory':{'roles':['inventory.reserve','inventory.read','inventory.release']}})
        else:claims.update(azp='protoforge-postman',realm_access={'roles':[kind]})
        claims.update(overrides)
        msg=b64(json.dumps(dict(alg='RS256',typ='JWT',kid='test')).encode())+'.'+b64(json.dumps(claims).encode())
        return msg+'.'+b64(self.key.sign(msg.encode(),padding.PKCS1v15(),hashes.SHA256()))


class Proxy:
    def __init__(self,inventory_port):
        self.port=inventory_port; self.rule=None; self.entered=threading.Event();self.resume=threading.Event();self.calls=[]
        owner=self
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*a):pass
            def do_GET(self):self.forward()
            def do_PUT(self):self.forward()
            def forward(self):
                body=self.rfile.read(int(self.headers.get('Content-Length',0)))
                owner.calls.append((self.command,self.path))
                rule=owner.rule
                if rule is not None and (rule.get('method') is None or rule['method']==self.command):owner.rule=None
                else:rule=None
                if rule and rule['mode']=='before':owner.entered.set();owner.resume.wait(10)
                if rule and rule['mode']=='reply':
                    status=rule['status'];payload=json.dumps(rule['body']).encode();media=rule.get('media','application/json')
                else:
                    c=HTTPConnection('127.0.0.1',owner.port,timeout=8)
                    try:
                        c.request(self.command,self.path,body=body,headers=dict(self.headers));res=c.getresponse();status=res.status;payload=res.read();media=res.headers['Content-Type'];c.close()
                    except OSError:
                        self.connection.close();return
                if rule and rule['mode'] in ('hold','drop'):
                    # The upstream response exists only after its transaction has committed.
                    owner.entered.set()
                    if rule['mode']=='drop':self.connection.shutdown(socket.SHUT_RDWR);self.connection.close();return
                    owner.resume.wait(10)
                try:self.send_response(status);self.send_header('Content-Type',media);self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload)
                except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass  # client gone during an intended fault (WinError 10053 on Windows)
        self.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        self.url='http://127.0.0.1:'+str(self.server.server_port)
        threading.Thread(target=self.server.serve_forever,daemon=True).start()
    def fault(self,mode,**kw):
        self.entered.clear();self.resume.clear();self.rule=dict(mode=mode,**kw)


class Rig:
    def __init__(self,real=None):
        self.tmp=Path(tempfile.mkdtemp(prefix='pf-reservations-'));self.container='pf-reservations-'+uuid.uuid4().hex[:12];self.processes={};self.logs=[]
        self.identity=None if real else Identity();self.ports={k:free_port() for k in ('production','inventory')};self.proxy=Proxy(self.ports['inventory'])
        self.env=os.environ.copy()
        # No broker here: a disposable Production must not read the queues of a local stack.
        self.env.update(RABBITMQ_HOST='127.0.0.1',RABBITMQ_PORT='1')
        # Nor take the gRPC port of a local Production.
        self.env['PRODUCTION_GRPC_PORT']=str(free_port())
        if real:
            # Real issuer, JWKS and client credentials; the secret only travels in the child environment.
            self.env.update(KEYCLOAK_ISSUER=real['issuer'],INVENTORY_TOKEN_URL=real['issuer']+'/protocol/openid-connect/token',
                INVENTORY_SERVICE_SUBJECT=real['subject'],INVENTORY_CLIENT_SECRET=real['secret'],INVENTORY_URL=self.proxy.url)
        else:
            self.env.update(KEYCLOAK_ISSUER=self.identity.url,
                SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=self.identity.url+'/jwks',
                INVENTORY_SERVICE_SUBJECT=SUBJECT,INVENTORY_CLIENT_SECRET='isolated-test-only',INVENTORY_TOKEN_URL=self.identity.url+'/token',INVENTORY_URL=self.proxy.url)
            self.human=self.identity.token('production');self.service=self.identity.token('service');self.reader=self.identity.token('inventory')
        self.p='http://127.0.0.1:'+str(self.ports['production']);self.i='http://127.0.0.1:'+str(self.ports['inventory'])
    def sql(self,db,sql,username='postgres_admin',password=None,check=True):
        cmd=['docker','exec','-i']
        if password:cmd+=['-e','PGPASSWORD='+password]
        cmd +=[self.container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U',username,'-d',db]
        if password:cmd+=['-h','127.0.0.1']
        return subprocess.run(cmd,input=sql,text=True,capture_output=True,check=check)
    def start_db(self):
        # Only production is initialized first, simulating a volume from TSK-03.
        cmd=['docker','run','--rm','-d','--name',self.container,'-p','127.0.0.1::5432',
             '-e','POSTGRES_USER=postgres_admin','-e','POSTGRES_PASSWORD=isolated-test-only','-e','POSTGRES_DB=postgres',
             '-e','PRODUCTION_DB_NAME=production','-e','PRODUCTION_DB_USER=production_app','-e','PRODUCTION_DB_PASSWORD=production-local-only',
             '-e','INVENTORY_DB_NAME=inventory','-e','INVENTORY_DB_USER=inventory_app','-e','INVENTORY_DB_PASSWORD=inventory-local-only',
             '-v',str(ROOT/'infra/postgres/10-production.sh')+':/docker-entrypoint-initdb.d/10-production.sh:ro',
             '-v',str(ROOT/'infra/postgres/20-inventory.sh')+':/provision-inventory.sh:ro','postgres:18.7']
        subprocess.run(cmd,check=True,capture_output=True)
        deadline=time.monotonic()+40
        while time.monotonic()<deadline:
            if self.sql('production','SELECT 1;',check=False).returncode==0:break
            time.sleep(.2)
        else:raise RuntimeError('PostgreSQL non pronto')
        self.bind_port()
    def bind_port(self):
        # Docker assigns a new ephemeral host port after a container restart.
        port=subprocess.check_output(['docker','port',self.container,'5432/tcp'],text=True).strip().split(':')[-1]
        for s in ('production','inventory'):
            self.env[s.upper()+'_DB_URL']=f'jdbc:postgresql://127.0.0.1:{port}/{s}?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1'
            self.env[s.upper()+'_PORT']=str(self.ports[s])
    def provision(self):
        return subprocess.run(['docker','exec',self.container,'bash','/provision-inventory.sh'],check=True,capture_output=True)
    def start(self,s,seed=False,jar=None):
        log=open(self.tmp/(s+'-'+str(len(self.logs))+'.log'),'w');self.logs.append(log)
        args=['java','-jar',str(jar or ROOT/f'backend/services/{s}/target/{s}-0.0.1-SNAPSHOT.jar')]
        if seed:args+=['--inventory.demo.load=true']
        proc=subprocess.Popen(args,env=self.env,stdout=log,stderr=subprocess.STDOUT);self.processes[s]=proc
        deadline=time.monotonic()+30
        while time.monotonic()<deadline:
            if proc.poll() is not None:raise RuntimeError(f'{s} exited; logs: {self.tmp}')
            try:
                if http(self.p if s=='production' else self.i,'/health',expect=200)[0]==200:
                    # ApplicationRunner follows web server readiness; wait for its transaction.
                    if not seed or self.sql('inventory','SELECT count(*) FROM material_stock;').stdout.strip()=='3':return
            except (OSError,ValueError):pass
            time.sleep(.1)
        raise RuntimeError(f'{s} not ready; logs: {self.tmp}')
    def stop(self,s,crash=False):
        proc=self.processes.pop(s,None)
        if proc and proc.poll() is None:
            proc.kill() if crash else proc.terminate()
            try:proc.wait(timeout=10)
            except subprocess.TimeoutExpired:proc.kill();proc.wait(timeout=10)
    def close(self):
        # Cleanup must also work after a failure while the disposable database is paused.
        self.proxy.resume.set()
        if self.identity:self.identity.resume.set()
        subprocess.run(['docker','unpause',self.container],capture_output=True)
        for s in list(self.processes):
            try:self.stop(s)
            except Exception as e:print('cleanup',s,e,flush=True)
        subprocess.run(['docker','stop',self.container],capture_output=True)
        self.proxy.server.shutdown()
        if self.identity:self.identity.server.shutdown()
        for f in self.logs:f.close()
    def order(self,quantity=20):
        suffix,revision=('026',1) if quantity==20 else ('005',2)
        body=dict(code='DIST-'+uuid.uuid4().hex[:20].upper(),quantity=quantity,specificationId='SPEC-DEMO-'+suffix,specificationRevision=revision,quoteId='QUOTE-DEMO-'+suffix)
        return http(self.p,PROD,'POST',body,self.human,201)[1]
    def request(self,order=None):
        payload=copy.deepcopy(DATA['examples']['inventoryRequest']);payload['workOrderId']=order or uid();return payload
    def reserve(self,order,key=None,expect=None):return http(self.p,PROD+'/'+order+'/material-reservations','POST',{},self.human,expect,headers={'Idempotency-Key':key or uid()})
    def attempt(self,order,request):return http(self.p,PROD+'/'+order+'/material-reservations/'+request,token=self.human,expect=200)[1]
    def action(self,order,request,action,expect=None):return http(self.p,PROD+'/'+order+'/material-reservations/'+request+'/'+action,'PUT' if action=='release' else 'POST',{},self.human,expect)
    def stock(self,code='MAT-DEMO-AL'):return http(self.i,'/api/inventory/materials/'+code+'/stock',token=self.reader,expect=200)[1]
    def release_direct(self,request):return http(self.i,INV+'/'+request+'/release','PUT',{},self.service,200)[1]
    def clean_stock(self):
        assert self.sql('inventory',"SELECT count(*) FROM reservation_requests WHERE status='RESERVED';").stdout.strip()=='0'
        self.sql('inventory',"UPDATE material_stock SET on_hand=CASE material_code WHEN 'MAT-DEMO-AL' THEN 30 WHEN 'MAT-DEMO-ST' THEN 10 ELSE 10 END;")
    def active_count(self):return int(self.sql('production',"SELECT count(*) FROM material_attempts;").stdout.strip())
    def parallel(self,functions):
        barrier=threading.Barrier(len(functions))
        def go(f):barrier.wait();return f()
        with futures.ThreadPoolExecutor(max_workers=len(functions)) as pool:return list(pool.map(go,functions))
    def lock(self,db,sql):
        proc=subprocess.Popen(['docker','exec','-i',self.container,'psql','-X','-qAt','-U','postgres_admin','-d',db],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,bufsize=1)
        proc.stdin.write('BEGIN; '+sql+" SELECT 'locked';\n");proc.stdin.flush()
        while proc.stdout.readline().strip()!='locked':
            if proc.poll() is not None:raise RuntimeError(proc.stderr.read())
        return proc
    def unlock(self,proc):proc.stdin.write('COMMIT;\n');proc.stdin.close();proc.wait(timeout=5)


def check(name):print('PASS',name,flush=True)

def main():
    rig=Rig();r=rig
    print('Evidence logs:',r.tmp,flush=True)
    try:
        r.start_db();r.start('production');old=r.order()
        r.provision();r.provision()
        assert http(r.p,PROD+'/'+old['id'],token=r.human,expect=200)[1]==old
        r.start('inventory',seed=True)
        for s in ('production','inventory'):
            with zipfile.ZipFile(ROOT/f'backend/services/{s}/target/{s}-0.0.1-SNAPSHOT.jar') as jar:
                assert json.loads(jar.read('BOOT-INF/classes/demo/material-reservations-demo-data.json'))=={k:DATA[k] for k in (('recipeBindings','recipes') if s=='production' else ('initialStock',))}
        for db,user,pwd in [('production','inventory_app','inventory-local-only'),('inventory','production_app','production-local-only')]:
            assert r.sql(db,'SELECT 1;',user,pwd,False).returncode!=0
        check('AC04-12/13 provisioning ripetuto su volume Produzione popolato; JAR/fonte e isolamento DB')
        # Seed is an explicit command, not startup behavior; repeat fails without changing stock.
        seeded=r.stock();r.stop('inventory')
        log=open(r.tmp/'seed-refused.log','w');proc=subprocess.Popen(['java','-jar',str(ROOT/'backend/services/inventory/target/inventory-0.0.1-SNAPSHOT.jar'),'--inventory.demo.load=true'],env=r.env,stdout=log,stderr=subprocess.STDOUT);r.processes['seed-refused']=proc
        assert proc.wait(timeout=30)!=0;r.processes.pop('seed-refused');log.close();assert 'Caricamento demo rifiutato: database non vuoto' in (r.tmp/'seed-refused.log').read_text();r.start('inventory');assert r.stock()==seeded
        check('AC04-12 seed ripetuto rifiutato, nessun incremento/azzeramento')
        # Both recipes, immutable old WorkOrder response, replay/release/new attempt/history.
        for quantity in (20,5):
            order=old if quantity==20 else r.order(5);key=uid();_,a,_=r.reserve(order['id'],key,201)
            expected=next(s['expectedLines'] for s in DATA['scenarios'] if s['id']==('first' if quantity==20 else 'second'))
            assert a['demand']['lines']==expected==a['lastObserved']['lines'];schema(a['demand'],'DemandSnapshot')
            assert http(r.p,PROD+'/'+order['id'],token=r.human,expect=200)[1]==order
            assert r.reserve(order['id'],key,200)[1]==a
            released=r.action(order['id'],a['requestId'],'release',200)[1]
            assert released['lastObserved']['version']==2
            assert r.action(order['id'],a['requestId'],'release',200)[1]==released
            assert r.reserve(order['id'],key,200)[1]==released
            assert http(r.i,INV+'/'+a['requestId'],'PUT',r.request(order['id']) if quantity==20 else dict(workOrderId=order['id'],specificationId='SPEC-DEMO-005',specificationRevision=2,recipeRevision=1,lines=expected),r.service,200)[1]['status']=='RELEASED'
        check('AC04-01/03/10 ricette 20/5, commit HTTP reale, replay, rilascio, API TSK-03 invariate')
        # Input checks do not create durable decisions.
        before=r.sql('inventory','SELECT count(*) FROM reservation_requests;').stdout
        variants=[]
        for q in ['0.000','1.00','01.000','1.000\n','1.000\r\n','1.000 ','1.000\t','1000000000000000.000','0.125',1.0,None]:
            x=r.request();x['lines'][0]['quantity']=q;variants.append(x)
        for field in ('specificationRevision','recipeRevision'):
            for v in [0,'1',1.5,2147483648,True]:x=r.request();x[field]=v;variants.append(x)
        x=r.request();x['lines']=[x['lines'][0]]*101;variants.append(x)
        x=r.request();x['lines'].append(x['lines'][0]);variants.append(x)
        x=r.request();x['lines'][0]['unit']='PCS';variants.append(x)
        for suffix in ('\n','\r\n',' ','\t'):
            x=r.request();x['lines'][0]['materialCode']+=suffix;variants.append(x)
            x=r.request();x['workOrderId']+=suffix;variants.append(x)
        variants.extend([{},None,[],{'sourceService':'production'},dict(r.request(),extra=True)])
        for x in variants:http(r.i,INV+'/'+uid(),'PUT',b'null' if x is None else x,r.service,400)
        http(r.i,INV+'/'+uid(),'PUT',{},r.service,415,media='text/plain')
        http(r.i,INV+'/'+uid(),token=r.service,expect=404)
        http(r.i,'/api/inventory/materials/ABSENT/stock',token=r.reader,expect=404)
        assert r.sql('inventory','SELECT count(*) FROM reservation_requests;').stdout==before
        check('AC04-02 validazione HTTP quantità/tipi/terminatori/101 righe/duplicati, nessuna decisione')
        # Each durable refusal propagates its complete decision without another GET.
        for reason in ('INSUFFICIENT_STOCK','MATERIAL_NOT_USABLE','ACTIVE_RESERVATION_EXISTS'):
            order=r.order();block=None
            if reason=='INSUFFICIENT_STOCK':r.sql('inventory',"UPDATE material_stock SET on_hand=2 WHERE material_code='MAT-DEMO-AUX';")
            elif reason=='MATERIAL_NOT_USABLE':r.sql('inventory',"UPDATE material_stock SET unit='KG' WHERE material_code='MAT-DEMO-AL';")
            else:
                block=uid();http(r.i,INV+'/'+block,'PUT',r.request(order['id']),r.service,201)
            key=uid();calls=len(r.proxy.calls);_,problem,_=r.reserve(order['id'],key,422 if reason=='MATERIAL_NOT_USABLE' else 409)
            assert r.proxy.calls[calls:]==[('PUT',INV+'/'+problem['requestId'])]
            rid=problem['requestId'];assert problem['code']==reason
            assert r.attempt(order['id'],rid)['lastObserved']==problem['decision']
            assert http(r.i,INV+'/'+rid,token=r.service,expect=200)[1]==problem['decision']
            assert r.reserve(order['id'],key,422 if reason=='MATERIAL_NOT_USABLE' else 409)[1]==problem
            assert r.action(order['id'],rid,'reconcile',200)[1]['lastObserved']==problem['decision']
            if block:r.release_direct(block)
            if reason=='MATERIAL_NOT_USABLE':r.sql('inventory',"UPDATE material_stock SET unit='PCE' WHERE material_code='MAT-DEMO-AL';")
            r.clean_stock()
            assert r.stock()['reserved']=='0.000'
        check('AC04-04 tre rifiuti durevoli e lastObserved integrale immediato/replay/reconcile')
        # Real overlapping transactions: hold stock, wait until both sessions block, then decide.
        hold=r.lock('inventory',"SELECT material_code FROM material_stock WHERE material_code='MAT-DEMO-AL' FOR UPDATE;")
        ids=[uid(),uid()];payloads=[r.request(),r.request()]
        with futures.ThreadPoolExecutor(2) as pool:
            fs=[pool.submit(http,r.i,INV+'/'+rid,'PUT',payload,r.service) for rid,payload in zip(ids,payloads)]
            deadline=time.monotonic()+.8
            blocked=0
            while time.monotonic()<deadline:
                blocked=int(r.sql('inventory',"SELECT count(*) FROM pg_stat_activity WHERE usename='inventory_app' AND wait_event_type='Lock';").stdout.strip())
                if blocked>=2:break
            assert blocked>=2,'two actual database waiters required'
            r.unlock(hold);results=[f.result() for f in fs]
        assert sorted(x[0] for x in results)==[201,409]
        assert r.stock()['reserved']=='20.000' and r.stock()['available']=='10.000'
        for rid,res in zip(ids,results):
            if res[0]==201:r.release_direct(rid)
        check('AC04-05 due transazioni PostgreSQL bloccate prima della decisione; un vincitore su 30 AL')
        # Same request concurrently, reordered replay, changed content, direct same-order race.
        rid=uid();payload=r.request()
        results=r.parallel([lambda:http(r.i,INV+'/'+rid,'PUT',payload,r.service),lambda:http(r.i,INV+'/'+rid,'PUT',payload,r.service)])
        assert sorted(x[0] for x in results)==[200,201] and results[0][1]==results[1][1]
        reverse=copy.deepcopy(payload);reverse['lines'].reverse();assert http(r.i,INV+'/'+rid,'PUT',reverse,r.service,200)[1]==results[0][1]
        change=copy.deepcopy(payload);change['lines'][0]['quantity']='1.000';assert http(r.i,INV+'/'+rid,'PUT',change,r.service,409)[1]['code']=='REQUEST_CONTENT_CONFLICT'
        r.release_direct(rid)
        order=uid();ids=[uid(),uid()];payload=r.request(order)
        results=r.parallel([lambda:http(r.i,INV+'/'+ids[0],'PUT',payload,r.service),lambda:http(r.i,INV+'/'+ids[1],'PUT',payload,r.service)])
        assert sorted(x[0] for x in results)==[201,409]
        for id,res in zip(ids,results):
            if res[0]==201:r.release_direct(id)
            else:assert res[1]['code']=='ACTIVE_RESERVATION_EXISTS'
        # Production key races and key on another order.
        order=r.order();key=uid();results=r.parallel([lambda:r.reserve(order['id'],key),lambda:r.reserve(order['id'],key)])
        assert all(x[0] in (200,201,202) for x in results)
        assert len({x[1]['requestId'] for x in results})==1
        rid=results[0][1]['requestId'];assert r.attempt(order['id'],rid)['status']=='RESERVED'
        another=r.order();assert r.reserve(another['id'],key,409)[1]['code']=='IDEMPOTENCY_KEY_REUSED'
        r.action(order['id'],rid,'release',200)
        before=r.active_count();keys=[uid(),uid()];results=r.parallel([lambda:r.reserve(another['id'],keys[0]),lambda:r.reserve(another['id'],keys[1])])
        assert sorted(x[0] for x in results)==[201,409];assert r.active_count()==before+1
        winner=next(x for x in results if x[0]==201)[1];r.action(another['id'],winner['requestId'],'release',200)
        check('AC04-06/07 duplicati concorrenti, ordine righe, payload diverso; doppie chiavi/ordine/identità')
        # Drop a real response after upstream commit; no new key; recover same ID.
        order=r.order();key=uid();r.proxy.fault('drop',method='PUT')
        _,a,_=r.reserve(order['id'],key,202);assert r.proxy.entered.is_set();rid=a['requestId'];assert a['status']=='UNKNOWN'
        assert http(r.i,INV+'/'+rid,token=r.service,expect=200)[1]['status']=='RESERVED'
        assert r.stock()['reserved']=='20.000';assert r.reserve(order['id'],key,202)[1]['requestId']==rid
        assert r.reserve(order['id'],uid(),409)[1]['code']=='ACTIVE_RESERVATION_EXISTS'
        assert r.action(order['id'],rid,'reconcile',200)[1]['status']=='RESERVED';assert r.stock()['reserved']=='20.000'
        r.action(order['id'],rid,'release',200)
        check('AC04-08 risposta eliminata dopo commit remoto verificato; recupero stesso ID senza doppio impegno')
        # Crash with durable intent before any inventory request, while token acquisition is paused.
        order=r.order();key=uid();r.identity.mode='pause';r.identity.entered.clear();r.identity.resume.clear()
        with futures.ThreadPoolExecutor(1) as pool:
            f=pool.submit(r.reserve,order['id'],key)
            assert r.identity.entered.wait(5);r.stop('production',crash=True);r.identity.mode=None;r.identity.resume.set()
            try:f.result()
            except OSError:pass
        r.start('production');a=r.reserve(order['id'],key,202)[1];rid=a['requestId'];assert a['status']=='PENDING'
        http(r.i,INV+'/'+rid,token=r.service,expect=404);r.action(order['id'],rid,'reconcile',200);r.action(order['id'],rid,'release',200)
        # Crash after upstream commit and before local recording, then crash after local recording.
        order=r.order();key=uid();r.proxy.fault('hold',method='PUT')
        with futures.ThreadPoolExecutor(1) as pool:
            f=pool.submit(r.reserve,order['id'],key)
            assert r.proxy.entered.wait(5)
            assert r.stock()['reserved']=='20.000';r.stop('production',crash=True);r.proxy.resume.set()
            try:f.result()
            except OSError:pass
        r.start('production');a=r.reserve(order['id'],key,202)[1];rid=a['requestId'];assert a['status']=='PENDING'
        a=r.action(order['id'],rid,'reconcile',200)[1];r.stop('production',crash=True);r.stop('inventory',crash=True)
        r.start('inventory');r.start('production');assert r.attempt(order['id'],rid)==a
        assert r.reserve(order['id'],key,200)[1]==a
        # Concurrent delayed reserve observation cannot undo a new RELEASE intent.
        r.proxy.fault('hold',method='GET')
        with futures.ThreadPoolExecutor(1) as pool:
            f=pool.submit(r.action,order['id'],rid,'reconcile')
            assert r.proxy.entered.wait(5)
            released=r.action(order['id'],rid,'release',200)[1];r.proxy.resume.set();assert f.result()[1]==released
        assert r.attempt(order['id'],rid)==released
        # A release commit can also be uncertain; intent survives process death.
        order=r.order();a=r.reserve(order['id'],expect=201)[1];rid=a['requestId'];r.proxy.fault('hold',method='PUT')
        with futures.ThreadPoolExecutor(1) as pool:
            f=pool.submit(r.action,order['id'],rid,'release')
            assert r.proxy.entered.wait(5);assert r.stock()['reserved']=='0.000';r.stop('production',crash=True);r.proxy.resume.set()
            try:f.result()
            except OSError:pass
        r.start('production');assert r.attempt(order['id'],rid)['status']=='RELEASE_PENDING'
        assert r.action(order['id'],rid,'release',202)[1]['intent']=='RELEASE'
        assert r.action(order['id'],rid,'reconcile',200)[1]['status']=='RELEASED'
        new=r.reserve(order['id'],expect=201)[1]
        assert http(r.i,INV+'/'+rid,'PUT',r.request(order['id']),r.service,200)[1]['status']=='RELEASED'
        results=r.parallel([lambda:r.release_direct(new['requestId']),lambda:r.release_direct(new['requestId'])]);assert results[0]==results[1]
        assert r.action(order['id'],new['requestId'],'reconcile',200)[1]['status']=='RELEASED'
        check('AC04-09/10 SIGKILL prima invio/dopo commit/prima-dopo registrazione/durante rilascio; risposta tardiva e release concorrente')
        # Dependency authorization/protocol/network/token failures; every attempt remains recoverable.
        for rule,cause in [({'status':401,'body':{}},'DEPENDENCY_AUTHORIZATION_FAILED'),({'status':403,'body':{}},'DEPENDENCY_AUTHORIZATION_FAILED'),({'status':200,'body':{}},'DEPENDENCY_PROTOCOL_ERROR'),({'status':400,'body':{}},'DEPENDENCY_REJECTED_REQUEST'),({'status':503,'body':{}},'DEPENDENCY_UNAVAILABLE')]:
            order=r.order();r.proxy.fault('reply',**rule);_,a,elapsed=r.reserve(order['id'],expect=202);assert a['technicalCause']==cause;assert elapsed<10
            r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        r.identity.mode='timeout';order=r.order();_,a,elapsed=r.reserve(order['id'],expect=202);r.identity.mode=None
        assert a['technicalCause']=='DEPENDENCY_TIMEOUT' and elapsed<10
        print('MEASURE token endpoint lento %.3fs / budget 10s'%elapsed,flush=True)
        r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        r.stop('inventory');order=r.order();_,a,elapsed=r.reserve(order['id'],expect=202);assert a['technicalCause']=='DEPENDENCY_UNAVAILABLE' and elapsed<10
        print('MEASURE Magazzino arrestato %.3fs / budget 10s'%elapsed,flush=True)
        r.start('inventory');r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        hold=r.lock('inventory',"SELECT material_code FROM material_stock WHERE material_code='MAT-DEMO-AL' FOR UPDATE;")
        _,p,elapsed=http(r.i,INV+'/'+uid(),'PUT',r.request(),r.service,503);r.unlock(hold)
        assert p['code']=='DECISION_TEMPORARILY_UNAVAILABLE' and elapsed<5
        print('MEASURE lock timeout Magazzino %.3fs / budget 5s'%elapsed,flush=True)
        check('AC04-11 guasti autorizzazione/protocollo/rete/token e lock timeout; budget misurati')
        # Real decoder: signature, issuer, audience, nbf/exp; roles cannot move between claims.
        for token,status in [(None,401),('bad',401),(r.identity.token('service',aud='other'),401),(r.identity.token('service',iss='wrong'),401),(r.identity.token('service',exp=int(time.time())-120),401),(r.identity.token('service',nbf=int(time.time())+120),401),(r.identity.token('service',azp='other'),403),(r.identity.token('service',sub='other'),403),(r.identity.token('service',resource_access={},realm_access={'roles':['inventory.reserve']}),403),(r.reader,403)]:
            http(r.i,INV+'/bad','PUT',{},token,status)
        bad=r.service.split('.');bad[2]=b64(b'invalid-signature');http(r.i,INV+'/bad','PUT',{},'.'.join(bad),401)
        for method,path in [('POST',PROD+'/bad/material-reservations'),('GET',PROD+'/bad/material-reservations/bad'),('POST',PROD+'/bad/material-reservations/bad/reconcile'),('PUT',PROD+'/bad/material-reservations/bad/release')]:
            for token,status in [(None,401),(r.identity.token('viewer'),403),(r.identity.token('production',aud='other'),401)]:http(r.p,path,method,{},token,status)
        order=r.order();a=r.reserve(order['id'],expect=201)[1];http(r.p,PROD+'/'+uid()+'/material-reservations/'+a['requestId'],token=r.human,expect=404)
        # Foreign owner is hidden even from the registered application, human inventory can read.
        r.sql('inventory',"UPDATE reservation_requests SET owner='other' WHERE id='"+a['requestId']+"';")
        http(r.i,INV+'/'+a['requestId'],token=r.service,expect=404);http(r.i,INV+'/'+a['requestId'],token=r.reader,expect=200)
        http(r.i,INV+'/'+a['requestId']+'/release','PUT',{},r.service,404)
        r.sql('inventory',"UPDATE reservation_requests SET owner='protoforge-production-service:"+SUBJECT+"' WHERE id='"+a['requestId']+"';")
        r.action(order['id'],a['requestId'],'release',200)
        check('AC04-13 decoder JWT reale, permessi/claim/client/subject, ordine-tentativo e proprietà applicativa')
        # Reconcile a previously unsent intention into each durable refusal: one GET + one PUT only.
        for reason in ('INSUFFICIENT_STOCK','MATERIAL_NOT_USABLE','ACTIVE_RESERVATION_EXISTS'):
            order=r.order();key=uid();r.proxy.fault('reply',status=503,body={})
            a=r.reserve(order['id'],key,202)[1];rid=a['requestId'];block=None
            if reason=='INSUFFICIENT_STOCK':r.sql('inventory',"UPDATE material_stock SET on_hand=2 WHERE material_code='MAT-DEMO-AUX';")
            elif reason=='MATERIAL_NOT_USABLE':r.sql('inventory',"UPDATE material_stock SET unit='KG' WHERE material_code='MAT-DEMO-AL';")
            else:
                block=uid();http(r.i,INV+'/'+block,'PUT',r.request(order['id']),r.service,201)
            before=len(r.proxy.calls);a=r.action(order['id'],rid,'reconcile',200)[1]
            assert a['status']=='REJECTED' and a['lastObserved']['reasonCode']==reason
            assert r.proxy.calls[before:]==[('GET',INV+'/'+rid),('PUT',INV+'/'+rid)]
            assert r.attempt(order['id'],rid)['lastObserved']==a['lastObserved']
            if block:r.release_direct(block)
            if reason=='MATERIAL_NOT_USABLE':r.sql('inventory',"UPDATE material_stock SET unit='PCE' WHERE material_code='MAT-DEMO-AL';")
            r.clean_stock()
        check('AC04-04 reconcile GET 404 → PUT con i tre rifiuti completi, senza GET aggiuntiva')
        # Every documented malformed/inconsistent refusal stays UNKNOWN and blocks a new identity.
        invalids=[x.get('value',x.get('problem')) for x in DATA['validationCounterexamples'] if x['schema']=='PersistedRejectionProblem']
        invalids += [x['problem'] for x in DATA['rejectionConsistencyCounterexamples']]
        for invalid in invalids:
            order=r.order();r.proxy.fault('reply',status=503,body={})
            a=r.reserve(order['id'],expect=202)[1]
            example=DATA['examples']['inventoryRequest'];example_id=DATA['examples']['inventoryInsufficientStockProblem']['requestId']
            def adapt(value):
                if isinstance(value,dict):return {k:adapt(v) for k,v in value.items()}
                if isinstance(value,list):return [adapt(v) for v in value]
                if value==example_id:return a['requestId']
                if value==example['workOrderId']:return order['id']
                if isinstance(value,str) and value==INV+'/'+example_id:return INV+'/'+a['requestId']
                return value
            r.proxy.fault('reply',method='PUT',status=409,body=adapt(invalid),media='application/problem+json')
            a=r.action(order['id'],a['requestId'],'reconcile',202)[1]
            assert a['status']=='UNKNOWN' and a['technicalCause']=='DEPENDENCY_PROTOCOL_ERROR' and 'lastObserved' not in a
            r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        check('AC04-02/04/11 controesempi del dataset: rifiuto incompleto/incoerente mai salvato REJECTED')
        # HTTP timeout after a committed real decision, then reconciliation without recreation.
        order=r.order();r.proxy.fault('hold',method='PUT')
        _,a,elapsed=r.reserve(order['id'],expect=202);r.proxy.resume.set()
        assert r.proxy.entered.is_set() and a['technicalCause']=='DEPENDENCY_TIMEOUT' and elapsed<10
        assert http(r.i,INV+'/'+a['requestId'],token=r.service,expect=200)[1]['status']=='RESERVED'
        print('MEASURE remote response timeout %.3fs / budget 10s'%elapsed,flush=True)
        # Reconcile whose GET also times out stays unresolved (202) within the reconcile budget, without a PUT.
        r.proxy.fault('hold',method='GET');before=len(r.proxy.calls)
        _,u,elapsed=r.action(order['id'],a['requestId'],'reconcile',202);r.proxy.resume.set()
        assert u['status']=='UNKNOWN' and u['technicalCause']=='DEPENDENCY_TIMEOUT' and r.proxy.calls[before:]==[('GET',INV+'/'+a['requestId'])] and elapsed<15
        print('MEASURE reconcile con GET in timeout %.3fs / budget 15s'%elapsed,flush=True)
        r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        # Missing token endpoint and a dependent PostgreSQL outage cannot become stock refusals.
        original_token_url=r.env['INVENTORY_TOKEN_URL'];r.stop('production');r.env['INVENTORY_TOKEN_URL']='http://127.0.0.1:'+str(free_port())+'/absent';r.start('production')
        order=r.order();_,a,elapsed=r.reserve(order['id'],expect=202);assert a['technicalCause']=='DEPENDENCY_UNAVAILABLE' and elapsed<10
        print('MEASURE token endpoint assente %.3fs / budget 10s'%elapsed,flush=True)
        r.stop('production');r.env['INVENTORY_TOKEN_URL']=original_token_url;r.start('production')
        r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        order=r.order();r.sql('inventory',"ALTER DATABASE inventory CONNECTION LIMIT 0;")
        r.sql('inventory',"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename='inventory_app';")
        _,a,elapsed=r.reserve(order['id'],expect=202);assert a['technicalCause']=='DEPENDENCY_UNAVAILABLE' and elapsed<10
        r.sql('inventory',"ALTER DATABASE inventory CONNECTION LIMIT -1;")
        r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        print('MEASURE dependency DB unavailable %.3fs / budget 10s'%elapsed,flush=True)
        # Before local intention commit no remote call is possible; second local transaction can fail after commit upstream.
        order=r.order();before=len(r.proxy.calls);hold=r.lock('production',"SELECT id FROM work_orders WHERE id='"+order['id']+"' FOR UPDATE;")
        _,error,elapsed=r.reserve(order['id'],expect=503);r.unlock(hold)
        assert error['code']=='DATABASE_UNAVAILABLE' and len(r.proxy.calls)==before and elapsed<10
        key=uid();r.proxy.fault('hold',method='PUT')
        with futures.ThreadPoolExecutor(1) as pool:
            f=pool.submit(r.reserve,order['id'],key)
            assert r.proxy.entered.wait(5)
            hold=r.lock('production',"SELECT id FROM work_orders WHERE id='"+order['id']+"' FOR UPDATE;")
            r.proxy.resume.set();result=f.result();r.unlock(hold)
        assert result[0]==503 and result[1]['code']=='DATABASE_UNAVAILABLE'
        a=r.reserve(order['id'],key,202)[1];assert a['status']=='PENDING'
        assert r.stock()['reserved']=='20.000'
        assert r.action(order['id'],a['requestId'],'reconcile',200)[1]['status']=='RESERVED'
        # Known remote state must never be recreated after a 404 or regressed on a contradictory response.
        r.proxy.fault('reply',method='GET',status=404,body={});before=len(r.proxy.calls)
        a=r.action(order['id'],a['requestId'],'reconcile',202)[1]
        assert a['technicalCause']=='DEPENDENCY_PROTOCOL_ERROR' and len(r.proxy.calls)==before+1
        r.action(order['id'],a['requestId'],'reconcile',200);r.action(order['id'],a['requestId'],'release',200)
        check('AC04-09/11 errore commit locale prima/dopo rete, dipendenza DB/token assenti, 404 dopo conferma')
        # Production DB unavailable: 503 within budget, same identity can be recovered afterwards.
        order=r.order();key=uid();before=len(r.proxy.calls)
        subprocess.run(['docker','pause',r.container],check=True,capture_output=True)
        try:_,error,elapsed=r.reserve(order['id'],key,503);assert error['code']=='DATABASE_UNAVAILABLE' and elapsed<10
        finally:subprocess.run(['docker','unpause',r.container],check=True,capture_output=True)
        assert len(r.proxy.calls)==before
        a=r.reserve(order['id'],key,201)[1];r.action(order['id'],a['requestId'],'release',200)
        print('MEASURE local DB unavailable %.3fs / budget 10s'%elapsed,flush=True)
        # Freeze the first demand even after a rejection, then change recipes inside an isolated JAR.
        order=r.order();r.sql('inventory',"UPDATE material_stock SET on_hand=2 WHERE material_code='MAT-DEMO-AUX';")
        rejected=r.reserve(order['id'],expect=409)[1];frozen=r.attempt(order['id'],rejected['requestId'])['demand'];r.clean_stock()
        source=ROOT/'backend/services/production/target/production-0.0.1-SNAPSHOT.jar'
        def variant(name,mutate):
            target=r.tmp/name
            with zipfile.ZipFile(source) as src,zipfile.ZipFile(target,'w') as dst:
                for info in src.infolist():
                    body=src.read(info.filename)
                    if info.filename=='BOOT-INF/classes/demo/material-reservations-demo-data.json':
                        data=json.loads(body);mutate(data);body=json.dumps(data).encode()
                    dst.writestr(info,body)
            return target
        def changed(data):data['recipes'][0]['perPiece'][0]['quantity']='2.000'
        r.stop('production');r.start('production',jar=variant('changed-recipes.jar',changed))
        a=r.reserve(order['id'],expect=201)[1];assert a['demand']==frozen;r.action(order['id'],a['requestId'],'release',200)
        assert http(r.p,PROD+'/'+old['id'],token=r.human,expect=200)[1]==old
        newer=r.order();a=r.reserve(newer['id'],expect=409)[1];assert r.attempt(newer['id'],a['requestId'])['demand']['lines'][0]['quantity']=='40.000'
        r.stop('production');r.start('production',jar=variant('missing-recipes.jar',lambda data:data.update(recipeBindings=[])))
        fresh=r.order();before=r.active_count();assert r.reserve(fresh['id'],expect=422)[1]['code']=='DEMAND_NOT_DEFINED';assert r.active_count()==before
        def overflow(data):data['recipes'][0]['perPiece'][0]['quantity']='999999999999999.000'
        r.stop('production');r.start('production',jar=variant('overflow-recipes.jar',overflow))
        assert r.reserve(fresh['id'],expect=422)[1]['code']=='DEMAND_OUT_OF_RANGE';assert r.active_count()==before
        r.stop('production');r.start('production')
        a=r.reserve(fresh['id'],expect=201)[1];r.action(fresh['id'],a['requestId'],'release',200)
        # Restart PostgreSQL itself (same container/data), plus both JVMs, and reread exact snapshots.
        r.stop('production');r.stop('inventory');subprocess.run(['docker','restart',r.container],check=True,capture_output=True)
        deadline=time.monotonic()+15
        while time.monotonic()<deadline:
            if r.sql('inventory','SELECT 1;',check=False).returncode==0:break
            time.sleep(.1)
        r.bind_port();r.start('inventory');r.start('production')
        assert http(r.p,PROD+'/'+old['id'],token=r.human,expect=200)[1]==old
        assert r.attempt(order['id'],rejected['requestId'])['demand']==frozen
        assert [r.stock(c) for c in ('MAT-DEMO-AL','MAT-DEMO-AUX')]==[dict(materialCode='MAT-DEMO-AL',unit='PCE',onHand='30.000',reserved='0.000',available='30.000'),dict(materialCode='MAT-DEMO-AUX',unit='KG',onHand='10.000',reserved='0.000',available='10.000')]
        check('AC04-01/02/12 fixture JAR mutata dopo rifiuto, vecchie commesse, ricetta assente/overflow, riavvio DB/JVM')
        print('ALL DISTRIBUTED CHECKS PASSED su '+platform.system()+' '+platform.release()+'; GUI Postman non eseguita da questo runner.',flush=True)
    finally:r.close()

def private_config():
    values={}
    for line in (ROOT/'infra/.env.inventory').read_text().splitlines():
        if line and not line.startswith('#'):
            k,v=line.split('=',1);values[k]=v
    if set(values)!={'INVENTORY_SERVICE_SUBJECT','INVENTORY_CLIENT_SECRET'}:raise ValueError('Configurazione privata inattesa')
    return values

def keycloak(issuer):
    spec=importlib.util.spec_from_file_location('bootstrap',ROOT/'tools/testing/production-smoke.py')
    bootstrap=importlib.util.module_from_spec(spec);spec.loader.exec_module(bootstrap)
    config=private_config()
    r=Rig(real=dict(issuer=issuer,subject=config['INVENTORY_SERVICE_SUBJECT'],secret=config['INVENTORY_CLIENT_SECRET']))
    print('Evidence logs (Keycloak reale):',r.tmp,flush=True)
    def stock(code):return r.stock(code)
    def expected(code,on_hand,reserved):
        unit='KG' if code.endswith('AUX') else 'PCE'
        return dict(materialCode=code,unit=unit,onHand=on_hand,reserved=reserved,available=str(Decimal(on_hand)-Decimal(reserved)))
    try:
        r.start_db();r.start('production');r.provision();r.start('inventory',seed=True)
        # Human tokens via PKCE on the demo users, service token via client credentials: all from the real issuer.
        r.human=bootstrap.get_token(issuer,'production-demo');viewer=bootstrap.get_token(issuer,'viewer-demo');r.reader=bootstrap.get_token(issuer,'inventory-demo')
        form=dict(grant_type='client_credentials',client_id='protoforge-production-service',client_secret=config['INVENTORY_CLIENT_SECRET'])
        with urllib.request.urlopen(issuer+'/protocol/openid-connect/token',data=urllib.parse.urlencode(form).encode(),timeout=5) as res:r.service=json.load(res)['access_token']
        rid=uid()
        for token,status in [(None,401),(viewer,403),(r.service,401)]:
            http(r.p,PROD+'/'+uid()+'/material-reservations','POST',{},token,status,headers={'Idempotency-Key':uid()})
            http(r.p,PROD+'/'+uid()+'/material-reservations/'+rid,token=token,expect=status)
        for token,status in [(None,401),(viewer,403),(r.human,403),(r.reader,403)]:
            http(r.i,INV+'/'+rid,'PUT',r.request(),token,status);http(r.i,INV+'/'+rid+'/release','PUT',{},token,status)
        for token,status in [(None,401),(viewer,403),(r.human,403)]:http(r.i,'/api/inventory/materials/MAT-DEMO-AL/stock',token=token,expect=status)
        assert http(r.i,'/api/inventory/materials/MAT-DEMO-AL/stock',token=r.service,expect=200)[1]==stock('MAT-DEMO-AL')==expected('MAT-DEMO-AL','30.000','0.000')
        check('AC04-13 Keycloak reale: PKCE production/viewer/inventory, client credentials, audience e matrice 401/403')
        first=r.order();key=uid();_,a,elapsed=r.reserve(first['id'],key,201)
        assert a['status']=='RESERVED' and a['lastObserved']['status']=='RESERVED'
        print('MEASURE reserve con token reale %.3fs / budget 10s'%elapsed,flush=True);assert elapsed<10
        assert [stock('MAT-DEMO-AL'),stock('MAT-DEMO-AUX')]==[expected('MAT-DEMO-AL','30.000','20.000'),expected('MAT-DEMO-AUX','10.000','2.500')]
        assert http(r.i,INV+'/'+a['requestId'],token=r.service,expect=200)[1]==a['lastObserved']==http(r.i,INV+'/'+a['requestId'],token=r.reader,expect=200)[1]
        assert r.reserve(first['id'],key,200)[1]==a
        second=r.order();_,problem,_=r.reserve(second['id'],uid(),409)
        assert problem['code']=='INSUFFICIENT_STOCK' and r.attempt(second['id'],problem['requestId'])['lastObserved']==problem['decision']
        assert r.reserve(first['id'],uid(),409)[1]['code']=='ACTIVE_RESERVATION_EXISTS'
        assert stock('MAT-DEMO-AL')==expected('MAT-DEMO-AL','30.000','20.000')
        released=r.action(first['id'],a['requestId'],'release',200)[1]
        assert released['status']=='RELEASED' and released['lastObserved']['version']==2
        assert r.action(first['id'],a['requestId'],'release',200)[1]==released
        assert [stock('MAT-DEMO-AL'),stock('MAT-DEMO-AUX')]==[expected('MAT-DEMO-AL','30.000','0.000'),expected('MAT-DEMO-AUX','10.000','0.000')]
        again=r.reserve(first['id'],uid(),201)[1];assert again['demand']==a['demand'] and again['requestId']!=a['requestId']
        check('AC04-03/04/10 Keycloak reale: riserva, replay, rifiuto, rilascio doppio e nuovo tentativo con giacenze')
        # Orderly restart of both JVMs: the same IDs, snapshots and stock are read back.
        snapshot=dict(order=http(r.p,PROD+'/'+first['id'],token=r.human,expect=200)[1],attempts=[r.attempt(first['id'],x) for x in (a['requestId'],again['requestId'])],
            rejected=r.attempt(second['id'],problem['requestId']),stock=[stock(c) for c in ('MAT-DEMO-AL','MAT-DEMO-AUX','MAT-DEMO-ST')])
        r.stop('production');r.stop('inventory');r.start('inventory');r.start('production')
        assert snapshot==dict(order=http(r.p,PROD+'/'+first['id'],token=r.human,expect=200)[1],attempts=[r.attempt(first['id'],x) for x in (a['requestId'],again['requestId'])],
            rejected=r.attempt(second['id'],problem['requestId']),stock=[stock(c) for c in ('MAT-DEMO-AL','MAT-DEMO-AUX','MAT-DEMO-ST')])
        assert snapshot['order']==first and first['status']=='CREATED'
        r.action(first['id'],again['requestId'],'release',200);assert stock('MAT-DEMO-AL')==expected('MAT-DEMO-AL','30.000','0.000')
        check('AC04-12 Keycloak reale: rilettura identica di commessa, tentativi e giacenze dopo riavvio delle JVM')
        print('ALL KEYCLOAK CHECKS PASSED su '+platform.system()+' '+platform.release()+'; GUI Postman non eseguita da questo runner.',flush=True)
    finally:r.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--keycloak',action='store_true',help='Percorso con il Keycloak locale reale invece dell\'emittente isolato')
    parser.add_argument('--issuer',default='http://localhost:8180/realms/protoforge-local')
    args=parser.parse_args()
    parsed=urllib.parse.urlparse(args.issuer)
    if parsed.scheme!='http' or parsed.hostname not in ('localhost','127.0.0.1'):parser.error('Sono ammessi solo emittenti HTTP locali')
    keycloak(args.issuer) if args.keycloak else main()
