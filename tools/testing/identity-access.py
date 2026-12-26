#!/usr/bin/env python3
"""Prova di accesso, collegamento, rinnovo e uscita con Keycloak vero e due provider simulati.

I provider sono due realm creati qui, con utenti inventati, e rimossi alla fine insieme a
collegamenti, ruoli e utenti di prova. Le durate ridotte valgono solo in una copia del realm.
Non stampa token, codici, cookie o segreti, nemmeno negli errori.
"""
import argparse
import base64
import hashlib
from html.parser import HTMLParser
import http.cookiejar
import importlib.util
import json
from pathlib import Path
import secrets
import sys
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[2]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


smoke = load('production_smoke', 'tools/testing/production-smoke.py')
providers = load('identity_providers', 'tools/development/provision-identity-providers.py')
Realm = providers.provisioning.Realm

CLIENT = 'protoforge-frontend-local'
CALLBACK, HOME = 'http://localhost:5173/auth/callback', 'http://localhost:5173/'
# Keycloak, dal proprio container, raggiunge se stesso su questa porta.
INTERNAL = 'http://localhost:8080'
A, B = 'prova-a', 'prova-b'
SHORT = 'prova-durate'
PREFIX, DOMAIN = 'prova-', '@example.invalid'
ROLES = ('production', 'quality', 'maintenance', 'inventory')
# ADR-0010 §4.
LIFETIMES = dict(accessTokenLifespan=300, ssoSessionIdleTimeout=1800, ssoSessionMaxLifespan=28800,
                 revokeRefreshToken=True, refreshTokenMaxReuse=0)
SHORT_TOKEN, SHORT_MAX = 10, 15


class Failed(Exception):
    """Fallimento descritto senza valori riservati."""


def require(condition, message):
    if not condition:
        raise Failed(message)


def ok(criterion, message):
    print(f'{criterion} · {message}: riuscito', flush=True)


class Page(HTMLParser):
    """Pagina di Keycloak ridotta a ciò che serve: moduli, pulsanti, collegamenti e avvisi."""
    MESSAGES = ('input-error', 'kc-error-message', 'kc-feedback-text', 'alert__title')

    def __init__(self, url, status, html):
        super().__init__()
        self.path, self.status = urllib.parse.urlparse(url).path, status
        self.forms, self.links, self.form, self.title, self.messages = {}, {}, None, '', []
        self.collect = None
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'form':
            self.form = dict(action=attrs.get('action', ''), fields={}, buttons=[])
            self.forms[attrs.get('id', '')] = self.form
        elif tag in ('input', 'button') and self.form is not None and attrs.get('name'):
            entry = attrs['name'], attrs.get('value') or ''
            if tag == 'button' or attrs.get('type') == 'submit':
                self.form['buttons'].append(entry)
            elif attrs.get('type') != 'checkbox':
                self.form['fields'][entry[0]] = entry[1]
        elif tag == 'a' and attrs.get('id'):
            self.links[attrs['id']] = attrs.get('href', '')
        marks = f'{attrs.get("id", "")} {attrs.get("class", "")}'
        if tag == 'title' or any(m in marks for m in self.MESSAGES):
            self.collect = tag

    def handle_endtag(self, tag):
        if tag == 'form':
            self.form = None
        if tag == self.collect:
            self.collect = None

    def handle_data(self, data):
        if self.collect == 'title':
            self.title += data.strip()
        elif self.collect and data.strip():
            self.messages.append(data.strip())

    @property
    def realm(self):
        parts = self.path.split('/')
        return parts[2] if len(parts) > 2 and parts[1] == 'realms' else ''

    @property
    def buttons(self):
        """Provider offerti dalla pagina."""
        return sorted(i.removeprefix('social-') for i in self.links if i.startswith('social-'))

    def describe(self):
        return (f'HTTP {self.status}, realm «{self.realm}», titolo «{self.title}», '
                f'moduli {sorted(self.forms)}, provider {self.buttons}, avvisi {self.messages}')


class Return:
    """Ritorno all'applicazione: l'indirizzo contiene il codice, quindi non si stampa."""
    def __init__(self, url):
        self.query = {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(url).query).items()}

    def describe(self):
        return f'ritorno all\'applicazione con parametri {sorted(self.query)}'


class Browser:
    """Una finestra privata: cookie propri e reindirizzamenti seguiti uno alla volta."""
    def __init__(self, base):
        self.base, self.requests = base, []
        self.opener = urllib.request.build_opener(smoke.NoRedirect(), urllib.request.HTTPCookieProcessor(
            http.cookiejar.CookieJar(policy=smoke.LocalhostCookiePolicy())))

    def open(self, url, form=None):
        data = None if form is None else urllib.parse.urlencode(form).encode()
        for _ in range(20):
            self.requests.append(url)
            try:
                response = self.opener.open(url, data=data, timeout=15)
            except urllib.error.HTTPError as error:
                response = error
            with response:
                body, location = response.read().decode(errors='replace'), response.headers.get('Location')
                status = response.status
            if status not in (301, 302, 303, 307) or not location:
                return Page(url, status, body)
            url, data = urllib.parse.urljoin(url, location), None
            if url.startswith(HOME):
                return Return(url)
            require(url.startswith(self.base + '/'), 'reindirizzamento verso un indirizzo non previsto')
        raise Failed('troppi reindirizzamenti')

    def submit(self, page, form_id, button=None, **fields):
        form = form_of(page, form_id)
        values = dict(form['fields'], **fields)
        if button:
            require(button in form['buttons'], f'pulsante {button[1]} assente: {page.describe()}')
            values[button[0]] = button[1]
        return self.open(urllib.parse.urljoin(self.base, form['action']), values)

    def choose(self, page, alias):
        require(isinstance(page, Page) and alias in page.buttons, f'provider {alias} non offerto: {page.describe()}')
        return self.open(urllib.parse.urljoin(self.base, page.links['social-' + alias]))


def form_of(page, form_id):
    require(isinstance(page, Page) and form_id in page.forms, f'modulo {form_id} atteso, trovato {page.describe()}')
    return page.forms[form_id]


class App:
    """Ciò che fa il frontend verso un realm: Authorization Code con PKCE, rinnovo, revoca, uscita."""
    def __init__(self, issuer):
        self.issuer, self.endpoint = issuer, issuer + '/protocol/openid-connect/'
        self.base = issuer.split('/realms/')[0]

    def start(self, browser):
        self.verifier, self.state = secrets.token_urlsafe(48), secrets.token_urlsafe(24)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(self.verifier.encode()).digest()).decode().rstrip('=')
        return browser.open(self.endpoint + 'auth?' + urllib.parse.urlencode(dict(
            client_id=CLIENT, response_type='code', scope='openid profile', redirect_uri=CALLBACK, state=self.state,
            code_challenge_method='S256', code_challenge=challenge)))

    def finish(self, page):
        require(isinstance(page, Return), f'accesso non completato: {page.describe()}')
        require(page.query.get('state') == self.state and 'code' in page.query, f'ritorno inatteso: {page.describe()}')
        status, tokens = self.post('token', grant_type='authorization_code', redirect_uri=CALLBACK,
                                   code=page.query['code'], code_verifier=self.verifier)
        require(status == 200, f'scambio del codice rifiutato: HTTP {status}, {tokens.get("error")}')
        return tokens

    def post(self, name, **form):
        data = urllib.parse.urlencode(dict(form, client_id=CLIENT)).encode()
        try:
            response = urllib.request.urlopen(self.endpoint + name, data=data, timeout=15)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else {}

    def renew(self, tokens):
        status, body = self.post('token', grant_type='refresh_token', refresh_token=tokens['refresh_token'])
        require(status == 200, f'rinnovo rifiutato: HTTP {status}, {body.get("error")}')
        require(body['refresh_token'] != tokens['refresh_token'], 'il rinnovo non ha consegnato un nuovo refresh token')
        return body

    def refused(self, tokens, when):
        status, body = self.post('token', grant_type='refresh_token', refresh_token=tokens['refresh_token'])
        require(status == 400 and body.get('error') == 'invalid_grant',
                f'refresh token {when}: atteso invalid_grant, ottenuto HTTP {status}, {body.get("error")}')

    def logout(self, browser, tokens):
        page = browser.open(self.endpoint + 'logout?' + urllib.parse.urlencode(dict(
            id_token_hint=tokens['id_token'], post_logout_redirect_uri=HOME)))
        require(isinstance(page, Return), f'uscita non completata: {page.describe()}')


def roles_in(tokens):
    payload = tokens['access_token'].split('.')[1]
    claims = json.loads(base64.urlsafe_b64decode(payload + '=' * (-len(payload) % 4)))
    return sorted(set(claims.get('realm_access', {}).get('roles', [])) & set(ROLES))


class Lab:
    """Realm, provider, utenti e ruoli di prova: tutto ciò che crea porta il prefisso e si rimuove."""
    def __init__(self, issuer):
        self.issuer, self.base = issuer, issuer.split('/realms/')[0]
        self.realm, self.app = Realm(issuer), App(issuer)
        self.created_roles, self.simulated, self.people = [], {}, {}

    def realms(self):
        # Realm.call lavora dentro un realm: per l'elenco basta accorciarne il percorso.
        root = Realm(self.base + '/realms/master')
        root.api = self.base + '/admin/realms'
        return root

    def other(self, name):
        return Realm(f'{self.base}/realms/{name}')

    def check_start(self):
        present = {p['alias'] for p in self.realm.call('GET', '/identity-provider/instances')} - {A, B}
        require(not present, f'il realm contiene già provider ({", ".join(sorted(present))}): '
                             'la prova non parte, per non toccare una configurazione reale')

    def prepare(self):
        for alias in (A, B):
            secret = secrets.token_urlsafe(32)
            roles = [dict(name=name) for name in ROLES]
            self.realms().call('POST', '', dict(
                realm=alias, enabled=True, sslRequired='none', roles=dict(realm=roles), clients=[dict(
                    clientId='protoforge', secret=secret, protocol='openid-connect', publicClient=False,
                    standardFlowEnabled=True, redirectUris=[f'{self.issuer}/broker/{alias}/endpoint'],
                    protocolMappers=[dict(name='ruoli', protocol='openid-connect',
                                          protocolMapper='oidc-usermodel-realm-role-mapper',
                                          config={'claim.name': 'roles', 'multivalued': 'true', 'jsonType.label': 'String',
                                                  'id.token.claim': 'true', 'access.token.claim': 'true',
                                                  'userinfo.token.claim': 'true'})])]))
            self.simulated[alias] = self.other(alias)
            public, internal = (f'{base}/realms/{alias}' for base in (self.base, INTERNAL))
            protocol = '/protocol/openid-connect/'
            providers.ensure_provider(self.realm, alias, 'oidc', 'protoforge', secret, dict(
                issuer=public, authorizationUrl=public + protocol + 'auth', tokenUrl=internal + protocol + 'token',
                userInfoUrl=internal + protocol + 'userinfo', jwksUrl=internal + protocol + 'certs',
                useJwksUrl='true', validateSignature='true', clientAuthMethod='client_secret_post',
                defaultScope='openid profile email'))

    def person(self, alias, name, email=None, roles=()):
        """Crea una persona presso un provider simulato."""
        return self._user(self.simulated[alias], name, email, roles)

    def local(self, name, email=None, roles=()):
        """Crea un utente di ProtoForge con password."""
        return self._user(self.realm, name, email, roles)

    def _user(self, realm, name, email, roles):
        username, password = PREFIX + name, secrets.token_urlsafe(18)
        realm.call('POST', '/users', dict(
            username=username, email=(email or username) + DOMAIN, enabled=True, emailVerified=True,
            firstName='Prova', lastName='Inventata',
            credentials=[dict(type='password', value=password, temporary=False)]))
        found = realm.call('GET', '/users?exact=true&username=' + username)[0]
        if roles:
            realm.call('POST', f'/users/{found["id"]}/role-mappings/realm', [realm.call('GET', '/roles/' + r) for r in roles])
        return dict(username=username, password=password, email=found['email'], id=found['id'])

    def users(self, email):
        return self.realm.call('GET', '/users?exact=true&email=' + urllib.parse.quote(email))

    def links(self, user_id):
        return sorted(i['identityProvider'] for i in self.realm.call('GET', f'/users/{user_id}/federated-identity'))

    def user_roles(self, user_id):
        """Ruoli applicativi effettivi, compresi quelli predefiniti."""
        found = self.realm.call('GET', f'/users/{user_id}/role-mappings/realm/composite')
        return sorted({r['name'] for r in found} & set(ROLES))

    def expect_only(self, email, user_id, links, roles):
        """Un solo utente con quell'email, con questi collegamenti e ruoli."""
        found = self.users(email)
        require([u['id'] for u in found] == [user_id], f'attesi un solo utente e lo stesso di prima, trovati {len(found)}')
        require(self.links(user_id) == sorted(links), f'collegamenti attesi {sorted(links)}, trovati {self.links(user_id)}')
        require(self.user_roles(user_id) == sorted(roles), f'ruoli attesi {sorted(roles)}, trovati {self.user_roles(user_id)}')

    def browser(self):
        return Browser(self.base)

    def provider_login(self, browser, page, alias, person, password=None):
        require(isinstance(page, Page) and page.realm == alias, f'attesa la pagina del provider {alias}: {page.describe()}')
        return browser.submit(page, 'kc-form-login', username=person['username'], password=password or person['password'])

    def enter(self, browser, alias, person):
        """Dalla pagina iniziale fino alla risposta di Keycloak dopo l'accesso presso il provider."""
        return self.provider_login(browser, browser.choose(self.app.start(browser), alias), alias, person)

    def confirm(self, browser, page):
        """Conferma di voler usare l'account esistente: segue la prova di possesso."""
        return browser.submit(page, 'kc-register-form', button=('submitAction', 'linkAccount'))

    def cleanup(self):
        """Rimuove solo ciò che porta i nomi di questa prova; ripete dopo un'esecuzione interrotta."""
        for user in self.realm.call('GET', f'/users?search={PREFIX}&max=200'):
            if user['username'].startswith(PREFIX) and user.get('email', '').endswith(DOMAIN):
                self.realm.call('DELETE', '/users/' + user['id'])
        for provider in self.realm.call('GET', '/identity-provider/instances'):
            if provider['alias'] in (A, B):
                self.realm.call('DELETE', '/identity-provider/instances/' + provider['alias'])
        for name in self.created_roles:
            self.realm.call('DELETE', '/roles/' + name)
        self.created_roles = []
        existing = {r['realm'] for r in self.realms().call('GET', '')}
        for name in (A, B, SHORT):
            if name in existing:
                self.other(name).call('DELETE', '')


def linking_between_providers(lab):
    """AC14-06: l'account esistente è nato da un provider, quindi non ha password."""
    person = lab.person(A, 'anna')
    other = lab.person(B, 'anna-b', email=person['username'])
    lab.app.finish(lab.enter(lab.browser(), A, person))
    user = lab.users(person['email'])[0]
    require(lab.links(user['id']) == [A], 'il primo accesso non ha creato il solo collegamento atteso')
    require(not lab.realm.call('GET', f'/users/{user["id"]}/credentials'), 'l\'utente nato dal provider ha una credenziale locale')

    browser = lab.browser()
    page = lab.enter(browser, B, other)
    page = lab.confirm(browser, page)
    print('  prova di possesso:', page.describe())
    page = lab.provider_login(browser, browser.choose(page, A), A, person)
    lab.app.finish(page)
    lab.expect_only(person['email'], user['id'], [A, B], [])
    ok('AC14-06', 'prova con il provider già collegato, un solo utente e due collegamenti')


CASES = [linking_between_providers]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--issuer', default='http://localhost:8180/realms/protoforge-local')
    args = parser.parse_args()
    url = urllib.parse.urlparse(args.issuer)
    if url.scheme != 'http' or url.hostname not in ('localhost', '127.0.0.1'):
        parser.error('La prova accetta solo un Keycloak locale su HTTP')
    lab, current, failed = Lab(args.issuer), 'preparazione', True
    try:
        lab.check_start()
        lab.cleanup()
        lab.prepare()
        for case in CASES:
            current = case.__doc__.split(':')[0]
            case(lab)
        failed = False
    except Exception as error:
        report(current, error)
    finally:
        lab.cleanup()
    sys.exit(failed)


def report(current, error):
    """Il testo delle eccezioni di libreria può contenere indirizzi con codici: si stampa solo il tipo."""
    print(f'{current} · FALLITO: {error if isinstance(error, Failed) else type(error).__name__}', flush=True)
    for frame in traceback.extract_tb(error.__traceback__):
        if Path(frame.filename).is_relative_to(ROOT):
            print(f'  {Path(frame.filename).relative_to(ROOT)}:{frame.lineno} in {frame.name}', flush=True)


if __name__ == '__main__':
    main()
