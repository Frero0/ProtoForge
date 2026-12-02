#!/usr/bin/env python3
"""Prova API con login demo PKCE. Crea dati univoci o rilegge una ricevuta senza token."""
import argparse
import importlib.util
import json
from pathlib import Path
import urllib.error
import urllib.parse
import urllib.request
import uuid

spec = importlib.util.spec_from_file_location('bootstrap', Path(__file__).with_name('production-smoke.py'))
bootstrap = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bootstrap)


def call(base, path, expected, token=None, body=None, media='application/json'):
    headers = {'Content-Type': media}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    data = None if body is None else (json.dumps(body).encode() if isinstance(body, dict) else body.encode())
    request = urllib.request.Request(base + path, headers=headers, data=data)
    try:
        response = urllib.request.urlopen(request, timeout=12)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        if response.code != expected:
            raise RuntimeError(f'{path}: atteso {expected}, ottenuto {response.code}')
        payload = response.read()
        result = json.loads(payload) if payload else None
        if expected in (400, 404, 409, 415, 422, 503):
            assert 'application/problem+json' in response.headers['Content-Type']
            assert result['status'] == expected and result['type'] == 'about:blank'
            codes = {400:'VALIDATION_ERROR',404:'ORDER_NOT_FOUND',409:'ORDER_CODE_CONFLICT',
                     415:'UNSUPPORTED_MEDIA_TYPE',422:'REFERENCE_NOT_USABLE',503:'DATABASE_UNAVAILABLE'}
            assert result['code'] == codes[expected]
        if expected == 201:
            assert response.headers['Location'] == '/api/production/work-orders/' + result['id']
        print(f'{request.get_method()} {path}: {expected}')
        return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', default='http://127.0.0.1:8080')
    parser.add_argument('--issuer', default='http://localhost:8180/realms/protoforge-local')
    parser.add_argument('--receipt', type=Path, required=True, help='File locale di ID/snapshot demo, senza segreti')
    parser.add_argument('--read', action='store_true', help='Rilegge gli snapshot della ricevuta dopo il riavvio')
    parser.add_argument('--unavailable', action='store_true', help='Attende 503 con database fermato, ricevuta già creata')
    args = parser.parse_args()
    for url in (args.base_url, args.issuer):
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme != 'http' or parsed.hostname not in ('localhost','127.0.0.1'):
            parser.error('Sono ammessi solo indirizzi HTTP locali')
    production = bootstrap.get_token(args.issuer, 'production-demo')
    viewer = bootstrap.get_token(args.issuer, 'viewer-demo')
    path = '/api/production/work-orders'
    if args.read or args.unavailable:
        for order in json.loads(args.receipt.read_text()):
            actual = call(args.base_url, path+'/'+order['id'], 503 if args.unavailable else 200, production)
            if not args.unavailable:
                assert actual == order, 'Snapshot differente dalla ricevuta'
        call(args.base_url, '/health', 200)
        return
    if args.receipt.exists():
        parser.error('Ricevuta già esistente: usare --read o un nuovo percorso; nessuna sovrascrittura')
    for token, status in [(None,401),(viewer,403)]:
        call(args.base_url,path,status,token,'{')
        call(args.base_url,path+'/bad',status,token)
    snapshots=[]
    for quantity, suffix, revision in [(20,'026',1),(5,'005',2)]:
        body=dict(code='SMOKE-'+uuid.uuid4().hex[:20].upper(),quantity=quantity,
                  specificationId='SPEC-DEMO-'+suffix,specificationRevision=revision,quoteId='QUOTE-DEMO-'+suffix)
        order=call(args.base_url,path,201,production,body)
        assert order['quantity'] == quantity and order['specification']['revision'] == revision
        assert order['quote']['quantity'] == quantity and order['status'] == 'CREATED'
        assert call(args.base_url,path+'/'+order['id'],200,production) == order
        call(args.base_url,path,409,production,body)
        snapshots.append(order)
    body['quantity']=0
    call(args.base_url,path,400,production,body)
    body['quantity']=20
    body['quoteId']='QUOTE-DEMO-REJECTED'
    call(args.base_url,path,422,production,body)
    call(args.base_url,path+'/bad',400,production)
    call(args.base_url,path+'/'+str(uuid.uuid4()),404,production)
    call(args.base_url,path,415,production,'{}','text/plain')
    args.receipt.write_text(json.dumps(snapshots,indent=2,ensure_ascii=False)+'\n')
    print('Ricevuta locale salvata; token usati solo in memoria.')


if __name__ == '__main__':
    main()
