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
# Client ID dei provider Google e GitHub finti, usati da identity-providers-config.py.
FAKE = 'credenziale-finta-'
ROLES = ('production', 'quality', 'maintenance', 'inventory')
MARK = 'Ruolo creato da identity-access.py'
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
        self.simulated = {}

    def realms(self):
        # Realm.call lavora dentro un realm: per l'elenco basta accorciarne il percorso.
        root = Realm(self.base + '/realms/master')
        root.api = self.base + '/admin/realms'
        return root

    def other(self, name):
        return Realm(f'{self.base}/realms/{name}')

    def installed(self):
        """Provider creati dalle prove e altri provider, che non vanno toccati."""
        found = self.realm.call('GET', '/identity-provider/instances')
        mine = {p['alias'] for p in found
                if p['alias'] in (A, B) or p.get('config', {}).get('clientId', '').startswith(FAKE)}
        return mine, {p['alias'] for p in found} - mine

    def check_start(self):
        present = self.installed()[1]
        require(not present, f'il realm contiene già provider ({", ".join(sorted(present))}): '
                             'la prova non parte, per non toccare una configurazione reale')

    def simulate(self):
        """provider simulati"""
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

    def assign(self, user_id, role):
        self.realm.call('POST', f'/users/{user_id}/role-mappings/realm', [self.realm.call('GET', '/roles/' + role)])

    def ensure_roles(self):
        """quality, maintenance e inventory nascono dai provisioning: qui si creano solo se mancano."""
        present = {r['name'] for r in self.realm.call('GET', '/roles?max=200')}
        for name in ROLES:
            if name not in present:
                self.realm.call('POST', '/roles', dict(name=name, description=MARK))

    def declared_roles(self, alias, person):
        """Ruoli che il provider dichiara nell'ID token di questa persona."""
        client = self.simulated[alias].call('GET', '/clients?clientId=protoforge')[0]
        token = self.simulated[alias].call(
            'GET', f'/clients/{client["id"]}/evaluate-scopes/generate-example-id-token?scope=openid&userId={person["id"]}')
        return sorted(set(token.get('roles', [])) & set(ROLES))

    def browser(self):
        return Browser(self.base)

    def session(self, name):
        """Un utente locale entrato con la password: finestra, applicazione e token."""
        user, browser, app = self.local(name), self.browser(), App(self.issuer)
        page = browser.submit(app.start(browser), 'kc-form-login', username=user['username'], password=user['password'])
        return browser, app, app.finish(page)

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
        for alias in self.installed()[0]:
            self.realm.call('DELETE', '/identity-provider/instances/' + alias)
        for role in self.realm.call('GET', '/roles?max=200&briefRepresentation=false'):
            if role['name'] in ROLES and role.get('description') == MARK:
                self.realm.call('DELETE', '/roles/' + role['name'])
        existing = {r['realm'] for r in self.realms().call('GET', '')}
        for name in (A, B, SHORT):
            if name in existing:
                self.other(name).call('DELETE', '')

    def snapshot(self):
        """Stato che la prova deve lasciare com'era."""
        return dict(realm=self.realm.call('GET', ''), roles=self.realm.call('GET', '/roles?max=200'),
                    providers=self.realm.call('GET', '/identity-provider/instances'),
                    users=self.realm.call('GET', '/users?max=200'),
                    realms=sorted(r['realm'] for r in self.realms().call('GET', '')))


def lasts(name, actual, expected):
    """Keycloak conta secondi interi: fra emissione e risposta può scattarne qualcuno."""
    require(expected - 3 <= actual <= expected, f'{name}: attesi {expected} secondi, ottenuti {actual}')


def refresh_values(lab):
    """AC14-10"""
    realm = lab.realm.call('GET', '')
    different = [name for name, value in LIFETIMES.items() if realm.get(name) != value]
    require(not different, f'valori del realm diversi dall\'ADR-0010 §4: {", ".join(different)}. '
                           'Un realm importato prima di TSK-14 conserva i precedenti: serve un container nuovo')
    tokens = lab.session('durate')[2]
    lasts('token di accesso', tokens['expires_in'], LIFETIMES['accessTokenLifespan'])
    lasts('refresh token', tokens['refresh_expires_in'], LIFETIMES['ssoSessionIdleTimeout'])
    ok('AC14-10', 'valori del realm nuovo e durate dei token consegnati')


def first_access(lab):
    """AC14-01"""
    for alias in (A, B):
        person = lab.person(alias, 'nuova-' + alias[-1])
        tokens = lab.app.finish(lab.enter(lab.browser(), alias, person))
        found = lab.users(person['email'])
        require(len(found) == 1 and lab.links(found[0]['id']) == [alias], 'atteso un utente nuovo con un collegamento')
        require(lab.user_roles(found[0]['id']) == [] and roles_in(tokens) == [], 'il nuovo utente ha un ruolo applicativo')
        require(not found[0]['emailVerified'], 'l\'email dichiarata dal provider risulta verificata')
        ok('AC14-01', f'primo accesso con {alias}, utente nuovo senza ruoli applicativi')


def role_assigned(lab):
    """AC14-03"""
    person = lab.person(A, 'attesa')
    tokens = lab.app.renew(lab.app.finish(lab.enter(lab.browser(), A, person)))
    require(roles_in(tokens) == [], 'ruolo presente prima dell\'assegnazione')
    ok('AC14-03', 'rinnovo senza ruolo assegnato, il token resta senza ruoli')
    lab.assign(lab.users(person['email'])[0]['id'], 'production')
    tokens = lab.app.renew(tokens)
    require(roles_in(tokens) == ['production'], 'il ruolo assegnato non compare nel token rinnovato')
    ok('AC14-03', 'ruolo assegnato, il token rinnovato lo contiene senza un nuovo accesso')


def no_role_from_provider(lab):
    """AC14-04"""
    lab.ensure_roles()
    default = lab.realm.call('GET', '')['defaultRole']['id']
    names = {r['name'] for r in lab.realm.call('GET', f'/roles-by-id/{default}/composites')}
    require(not names & set(ROLES), 'un ruolo applicativo è predefinito')
    ok('AC14-04', 'nessuno dei quattro ruoli è predefinito')
    for alias in (A, B):
        require(not lab.realm.call('GET', f'/identity-provider/instances/{alias}/mappers'), 'mapper presente sul provider')
        person = lab.person(alias, 'ruoli-' + alias[-1], roles=ROLES)
        require(lab.declared_roles(alias, person) == sorted(ROLES), 'il provider simulato non dichiara i quattro ruoli')
        tokens = lab.app.finish(lab.enter(lab.browser(), alias, person))
        user = lab.users(person['email'])[0]
        require(lab.user_roles(user['id']) == [] and roles_in(tokens) == [], 'ruolo ricavato dal provider')
        ok('AC14-04', f'{alias} dichiara i quattro ruoli, l\'utente non ne riceve')


def linking_with_password(lab):
    """AC14-05"""
    user = lab.local('locale', roles=['production'])
    person = lab.person(A, 'locale-a', email=user['username'])
    unchanged = user['email'], user['id'], [], ['production']

    browser = lab.browser()
    page = lab.enter(browser, A, person)
    form_of(page, 'kc-register-form')
    lab.expect_only(*unchanged)
    require('kc-form-login' in lab.app.start(browser).forms, 'dopo l\'annullamento risulta una sessione aperta')
    lab.expect_only(*unchanged)
    ok('AC14-05', 'annullamento alla conferma, nessun collegamento')

    browser = lab.browser()
    page = lab.confirm(browser, lab.enter(browser, A, person))
    require(A not in page.buttons, f'la prova offre il provider da collegare: {page.describe()}')
    require('kc-form-login' in lab.app.start(browser).forms, 'dopo l\'annullamento risulta una sessione aperta')
    lab.expect_only(*unchanged)
    ok('AC14-05', 'annullamento alla richiesta della password, nessun collegamento')

    # A un utente senza collegamenti Keycloak propone anche gli altri provider: non devono valere come prova.
    stranger = lab.person(B, 'locale-b', email=user['username'])
    browser = lab.browser()
    page = lab.confirm(browser, lab.enter(browser, A, person))
    if B in page.buttons:
        page = lab.provider_login(browser, browser.choose(page, B), B, stranger)
        require(isinstance(page, Page), 'un provider non collegato ha superato la prova')
        lab.expect_only(*unchanged)
        ok('AC14-05', 'prova con un provider non collegato rifiutata, nessun collegamento')

    browser = lab.browser()
    page = lab.confirm(browser, lab.enter(browser, A, person))
    page = browser.submit(page, 'kc-form-login', password=secrets.token_urlsafe(18))
    form_of(page, 'kc-form-login')
    require(page.realm == lab.realm.name and page.messages, f'password errata senza avviso: {page.describe()}')
    lab.expect_only(*unchanged)
    ok('AC14-05', 'password errata, nessun collegamento')

    # Stessa pagina: dopo l'errore la prova si può ancora completare.
    tokens = lab.app.finish(browser.submit(page, 'kc-form-login', password=user['password']))
    lab.expect_only(user['email'], user['id'], [A], ['production'])
    require(roles_in(tokens) == ['production'], 'il token non contiene il ruolo dell\'utente esistente')
    ok('AC14-05', 'password corretta, un solo utente con il proprio ruolo')


def linking_between_providers(lab):
    """AC14-06"""
    person = lab.person(A, 'anna')
    other = lab.person(B, 'anna-b', email=person['username'])
    stranger = lab.person(A, 'estranea')
    lab.app.finish(lab.enter(lab.browser(), A, person))
    user = lab.users(person['email'])[0]
    require(not lab.realm.call('GET', f'/users/{user["id"]}/credentials'), 'l\'utente nato dal provider ha una credenziale locale')
    lab.assign(user['id'], 'production')
    unchanged = user['email'], user['id'], [A], ['production']
    lab.expect_only(*unchanged)

    def proof():
        browser = lab.browser()
        page = lab.confirm(browser, lab.enter(browser, B, other))
        require(page.buttons == [A], f'la prova deve offrire solo il provider già collegato: {page.describe()}')
        return browser, browser.choose(page, A)

    browser = lab.browser()
    form_of(lab.enter(browser, B, other), 'kc-register-form')
    require('kc-form-login' in lab.app.start(browser).forms, 'dopo l\'annullamento risulta una sessione aperta')
    lab.expect_only(*unchanged)
    ok('AC14-06', 'annullamento alla conferma, nessun nuovo collegamento')

    # Il provider comunica l'annullamento così: error=access_denied con lo stesso state.
    browser, page = proof()
    request = next(r for r in reversed(browser.requests) if f'/realms/{A}/protocol/openid-connect/auth?' in r)
    state = urllib.parse.parse_qs(urllib.parse.urlparse(request).query)['state'][0]
    page = browser.open(f'{lab.issuer}/broker/{A}/endpoint?' + urllib.parse.urlencode(dict(error='access_denied', state=state)))
    require(isinstance(page, Page) and page.status == 200 and page.buttons == [A],
            f'annullamento presso il provider non riconosciuto: {page.describe()}')
    lab.expect_only(*unchanged)
    ok('AC14-06', 'annullamento presso il provider, nessun nuovo collegamento')

    browser, page = proof()
    page = lab.provider_login(browser, page, A, person, password=secrets.token_urlsafe(18))
    require(isinstance(page, Page) and page.realm == A, f'password errata accettata: {page.describe()}')
    lab.expect_only(*unchanged)
    ok('AC14-06', 'accesso fallito presso il provider, nessun nuovo collegamento')

    browser, page = proof()
    page = lab.provider_login(browser, page, A, stranger)
    require(isinstance(page, Page), 'un altro account del provider ha superato la prova')
    lab.expect_only(*unchanged)
    require(all(B not in lab.links(u['id']) for u in lab.users(stranger['email'])), 'collegamento finito su un altro utente')
    ok('AC14-06', 'prova con un altro account dello stesso provider, nessun nuovo collegamento')

    browser, page = proof()
    tokens = lab.app.finish(lab.provider_login(browser, page, A, person))
    lab.expect_only(user['email'], user['id'], [A, B], ['production'])
    require(roles_in(tokens) == ['production'], 'il token non contiene il ruolo dell\'utente esistente')
    ok('AC14-06', 'prova riuscita con il provider già collegato, un solo utente e due collegamenti')

    lab.app.finish(lab.enter(lab.browser(), B, other))
    lab.expect_only(user['email'], user['id'], [A, B], ['production'])
    ok('AC14-06', 'accesso successivo con il secondo provider, stesso utente')


def same_username(lab):
    """AC14-07"""
    user = lab.local('omonimo', roles=['production'])
    for alias in (A, B):
        person = lab.person(alias, 'omonimo', email=f'prova-altra-{alias[-1]}')
        page = lab.enter(lab.browser(), alias, person)
        form_of(page, 'kc-register-form')
        require(not lab.users(person['email']), 'creato un utente senza conferma')
        lab.expect_only(user['email'], user['id'], [], ['production'])
        ok('AC14-07', f'stesso nome utente ed email diversa con {alias}, nessun collegamento automatico')
        require(lab.realm.call('GET', '/identity-provider/instances/' + alias)['trustEmail'] is False, 'Trust Email attiva')
        ok('AC14-07', f'Trust Email disattivata in {alias}')


def single_use(lab):
    """AC14-11"""
    browser, app, first = lab.session('monouso')
    tab = App(lab.issuer)
    other = tab.finish(tab.start(browser))
    second = app.renew(first)
    app.refused(first, 'già usato')
    ok('AC14-11', 'refresh token già usato rifiutato')
    # Keycloak tratta il riuso come possibile furto e scollega l'applicazione dalla sessione (ADR-0010).
    app.refused(second, 'nuovo, dopo il riuso del precedente')
    tab.refused(other, 'dell\'altra scheda, dopo il riuso')
    ok('AC14-11', 'dopo un riuso sono rifiutati anche il token nuovo e quello di un\'altra scheda')


def two_tabs(lab):
    """AC14-12"""
    browser, one, first = lab.session('schede')
    two = App(lab.issuer)
    # Stessi cookie: la seconda scheda entra senza credenziali, dalla sessione di Keycloak.
    second = two.finish(two.start(browser))
    for _ in range(3):
        first, second = one.renew(first), two.renew(second)
    first = one.renew(one.renew(first))
    two.renew(second)
    ok('AC14-12', 'due schede della stessa sessione rinnovano più volte senza invalidarsi')


def maximum_duration(lab):
    """AC14-13"""
    realm = json.loads((ROOT / 'infra/keycloak/protoforge-local-realm.json').read_text(encoding='utf-8'))
    lab.realms().call('POST', '', dict(realm, realm=SHORT, accessTokenLifespan=SHORT_TOKEN, ssoSessionMaxLifespan=SHORT_MAX))
    app, browser = App(f'{lab.base}/realms/{SHORT}'), lab.browser()
    demo = next(u for u in realm['users'] if u['username'] == 'viewer-demo')
    page = app.start(browser)
    started = time.monotonic()
    tokens = app.finish(browser.submit(page, 'kc-form-login', username=demo['username'], password=demo['credentials'][0]['value']))
    lasts('token ridotto', tokens['expires_in'], SHORT_TOKEN)
    time.sleep(max(0, started + SHORT_MAX - SHORT_TOKEN + 3 - time.monotonic()))
    tokens = app.renew(tokens)
    require(0 < tokens['expires_in'] <= SHORT_TOKEN - 2, 'il token supera la durata massima della sessione')
    ok('AC14-13', 'vicino alla durata massima il token rinnovato è più breve')
    time.sleep(max(0, started + SHORT_MAX + 2 - time.monotonic()))
    app.refused(tokens, 'oltre la durata massima')
    require('kc-form-login' in app.start(browser).forms, 'la sessione di Keycloak è ancora aperta')
    ok('AC14-13', 'oltre la durata massima il rinnovo è rifiutato e serve un nuovo accesso')


def leaving(lab):
    """AC14-20"""
    browser, app, tokens = lab.session('revoca')
    status, body = app.post('revoke', token=tokens['refresh_token'], token_type_hint='refresh_token')
    require(status == 200, f'revoca rifiutata: HTTP {status}, {body.get("error")}')
    app.refused(tokens, 'dopo la revoca')
    ok('AC14-20', 'refresh token rifiutato dopo la revoca')
    app.logout(browser, tokens)
    require('kc-form-login' in app.start(browser).forms, 'la sessione di Keycloak è ancora aperta')
    ok('AC14-20', 'uscita dopo la revoca, sessione di Keycloak chiusa')

    browser, app, tokens = lab.session('uscita')
    tab = App(lab.issuer)
    other = tab.finish(tab.start(browser))
    app.logout(browser, tokens)
    app.refused(tokens, 'dopo la sola chiusura della sessione')
    ok('AC14-20', 'refresh token rifiutato dopo la sola chiusura della sessione')
    tab.refused(other, 'dell\'altra scheda dopo l\'uscita')
    ok('AC14-20', 'l\'altra scheda scopre l\'uscita al rinnovo successivo')
    require('kc-form-login' in app.start(browser).forms, 'la sessione di Keycloak è ancora aperta')


def account_choice(lab):
    """AC14-21"""
    for alias in (A, B):
        person, browser = lab.person(alias, 'scelta-' + alias[-1]), lab.browser()
        tokens = lab.app.finish(lab.enter(browser, alias, person))
        request = next(r for r in browser.requests if f'/realms/{alias}/protocol/openid-connect/auth?' in r)
        query = urllib.parse.parse_qs(urllib.parse.urlparse(request).query)
        require(query.get('prompt') == ['select_account'], 'prompt=select_account assente dalla richiesta al provider')
        ok('AC14-21', f'richiesta a {alias} con prompt=select_account')
        lab.app.logout(browser, tokens)
        require(lab.simulated[alias].call('GET', f'/users/{person["id"]}/sessions'), 'l\'uscita ha chiuso anche il provider')
        ok('AC14-21', f'dopo l\'uscita la sessione presso {alias} è ancora aperta')


CASES = [Lab.simulate, linking_between_providers, refresh_values, first_access, role_assigned, no_role_from_provider,
         linking_with_password, same_username, single_use, two_tabs, maximum_duration, leaving, account_choice]


def main():
    run(__doc__, CASES)


def run(description, cases):
    """Esegue i casi in ordine, si ferma al primo fallimento e rimuove sempre ciò che ha creato."""
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument('--issuer', default='http://localhost:8180/realms/protoforge-local')
    args = parser.parse_args()
    url = urllib.parse.urlparse(args.issuer)
    # Keycloak costruisce le proprie pagine su localhost: con 127.0.0.1 i cookie non corrisponderebbero.
    if url.scheme != 'http' or url.hostname != 'localhost' or '/realms/' not in url.path:
        parser.error('la prova accetta solo un Keycloak locale, indicato come http://localhost:porta/realms/nome')
    lab, current, failed = Lab(args.issuer), 'preparazione', True
    try:
        # Prima di questo controllo non si modifica nulla.
        lab.check_start()
    except Exception as error:
        report(current, error)
        sys.exit(1)
    try:
        lab.cleanup()
        before = lab.snapshot()
        for case in cases:
            current = case.__doc__
            case(lab)
        failed = False
    except Exception as error:
        report(current, error)
    finally:
        try:
            lab.cleanup()
            require(failed or lab.snapshot() == before, 'il realm non è tornato allo stato iniziale')
        except Exception as error:
            failed = True
            report('pulizia', error)
    if not failed:
        print('Realm, provider, ruoli e utenti di prova rimossi; stato iniziale ripristinato.')
    sys.exit(failed)


def report(current, error):
    """Il testo delle eccezioni di libreria può contenere indirizzi con codici: non si stampa."""
    if isinstance(error, (Failed, providers.Refused)):
        reason = error
    elif isinstance(error, urllib.error.HTTPError):
        reason = f'Keycloak risponde HTTP {error.code}'
    elif isinstance(error, OSError):
        reason = f'Keycloak non raggiungibile o connessione interrotta ({type(error).__name__})'
    else:
        reason = type(error).__name__
    print(f'{current} · FALLITO: {reason}', flush=True)
    for frame in traceback.extract_tb(error.__traceback__):
        if Path(frame.filename).is_relative_to(ROOT):
            print(f'  {Path(frame.filename).relative_to(ROOT)}:{frame.lineno} in {frame.name}', flush=True)


if __name__ == '__main__':
    main()
