#!/usr/bin/env python3
"""Prova locale Keycloak -> Produzione con Authorization Code + PKCE, senza stampare token."""
import argparse
import base64
import hashlib
import http.cookiejar
import json
import secrets
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser


class LoginForm(HTMLParser):
    def __init__(self):
        super().__init__()
        self.action = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'form' and attrs.get('id') == 'kc-form-login':
            self.action = attrs['action']


class LocalhostCookiePolicy(http.cookiejar.DefaultCookiePolicy):
    def return_ok_secure(self, cookie, request):
        # I browser trattano localhost come contesto attendibile anche su HTTP.
        if urllib.parse.urlparse(request.get_full_url()).hostname in ('localhost', '127.0.0.1'):
            return True
        return super().return_ok_secure(cookie, request)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def get_token(issuer, username):
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
    state = secrets.token_urlsafe(24)
    callback = 'http://127.0.0.1:18080/callback'
    session = urllib.request.build_opener(NoRedirect(), urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar(policy=LocalhostCookiePolicy())))
    params = dict(client_id='protoforge-postman', response_type='code', scope='openid',
                  redirect_uri=callback, code_challenge_method='S256', code_challenge=challenge, state=state)
    with session.open(issuer + '/protocol/openid-connect/auth?' + urllib.parse.urlencode(params), timeout=15) as page:
        parser = LoginForm()
        parser.feed(page.read().decode())
    if not parser.action:
        raise RuntimeError('Form Keycloak non trovato: controllare realm e pagina di login')
    data = urllib.parse.urlencode(dict(username=username, password='demo-local-only')).encode()
    try:
        session.open(parser.action, data=data, timeout=15)
    except urllib.error.HTTPError as response:
        if response.code != 302:
            raise RuntimeError('Login Keycloak non riuscito: HTTP ' + str(response.code)) from None
        location = urllib.parse.urlparse(response.headers['Location'])
    else:
        raise RuntimeError('Login non completato: controllare utente demo e azioni richieste')
    values = urllib.parse.parse_qs(location.query)
    if location.scheme + '://' + location.netloc + location.path != callback or values.get('state') != [state]:
        raise RuntimeError('Callback o state non corrispondenti')
    data = urllib.parse.urlencode(dict(grant_type='authorization_code', client_id='protoforge-postman',
                                      redirect_uri=callback, code=values['code'][0], code_verifier=verifier)).encode()
    with session.open(issuer + '/protocol/openid-connect/token', data=data, timeout=15) as response:
        return json.load(response)['access_token']


def check(base, path, expected, token=None, body=None):
    headers = {'Authorization': 'Bearer ' + token} if token else {}
    request = urllib.request.Request(base + path, headers=headers)
    try:
        response = urllib.request.urlopen(request, timeout=15)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        actual = response.code
        payload = response.read()
        if actual != expected:
            raise RuntimeError(f'{path}: atteso {expected}, ottenuto {actual}')
        if body is not None and json.loads(payload) != body:
            raise RuntimeError(f'{path}: JSON inatteso')
    print(f'{path}: HTTP {actual} (atteso {expected})')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', default='http://127.0.0.1:8080')
    parser.add_argument('--issuer', default='http://localhost:8180/realms/protoforge-local')
    args = parser.parse_args()
    # Le credenziali pubbliche della fixture non devono essere inviate a server esterni.
    for url in (args.base_url, args.issuer):
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme != 'http' or parsed.hostname not in ('localhost', '127.0.0.1'):
            parser.error('La prova dimostrativa accetta solo indirizzi HTTP locali')
    check(args.base_url, '/health', 200, body={'status': 'UP'})
    check(args.base_url, '/api/production/diagnostics', 401)
    check(args.base_url, '/api/production/diagnostics', 401, 'not-a-jwt')
    production = get_token(args.issuer, 'production-demo')
    viewer = get_token(args.issuer, 'viewer-demo')
    check(args.base_url, '/api/production/diagnostics', 200, production, {'service': 'production'})
    check(args.base_url, '/api/production/diagnostics', 403, viewer)
    check(args.base_url, '/unlisted', 403, production)
    print('Percorso reale Keycloak -> Produzione verificato; token conservati solo in memoria.')


if __name__ == '__main__':
    main()
