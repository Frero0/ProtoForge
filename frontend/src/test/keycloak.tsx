import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { AuthProvider } from 'react-oidc-context';
import { MemoryRouter } from 'react-router';
import { User } from 'oidc-client-ts';
import { vi } from 'vitest';
import { App } from '../App';
import { cleanCallbackUrl, createUserManager, issuer } from '../auth/oidc';
import { SessionProvider } from '../auth/SessionProvider';
import { useSession, type Session } from '../auth/SessionContext';
import type { Plant } from './plant';
import { jsonResponse } from './productionFixtures';
import { fakeToken } from './session';
type Answer = () => Response | Promise<Response>;
/** Keycloak simulato: refresh token monouso, rinnovo, revoca e controllo di raggiungibilità. */
export class Keycloak {
  readonly calls: { path: string; body: URLSearchParams }[] = [];
  roles: string[]; lifetime = 300; up = true;
  private current = 1; private answers: { path: string; answer: Answer }[] = [];
  constructor(...roles: string[]) { this.roles = roles; }
  count(path: string) { return this.calls.filter(call => call.path === path).length; }
  /** Una sola risposta diversa dal solito, per il prossimo rinnovo o la prossima revoca. */
  once(path: 'token' | 'revoke', answer: Answer) { this.answers.push({ path, answer }); }
  user(state?: unknown) {
    return new User({ access_token: fakeToken(this.roles), refresh_token: `refresh-${this.current}`, id_token: 'id-di-prova', token_type: 'Bearer', scope: 'openid profile', userState: state,
      expires_at: Math.floor(Date.now() / 1000) + this.lifetime, profile: { sub: 'demo', name: 'Persona demo', preferred_username: 'persona-demo', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } });
  }
  renewed = () => jsonResponse({ access_token: fakeToken(this.roles), refresh_token: `refresh-${++this.current}`, token_type: 'Bearer', expires_in: this.lifetime, scope: 'openid profile' });
  readonly transport = vi.fn<typeof fetch>((input, init) => {
    const path = String(input).split('/').at(-1)!;
    if (path !== 'openid-configuration') this.calls.push({ path, body: new URLSearchParams(String(init?.body)) });
    const planned = this.answers.findIndex(item => item.path === path); if (planned >= 0) return Promise.resolve(this.answers.splice(planned, 1)[0].answer());
    if (!this.up) return Promise.reject(new TypeError('Keycloak spento'));
    if (path === 'openid-configuration') return Promise.resolve(jsonResponse({ issuer, token_endpoint: `${issuer}/token`, revocation_endpoint: `${issuer}/revoke`, end_session_endpoint: `${issuer}/logout` }));
    if (path === 'revoke') return Promise.resolve(new Response('', { status: 200 }));
    return Promise.resolve(this.calls.at(-1)!.body.get('refresh_token') === `refresh-${this.current}` ? this.renewed() : jsonResponse({ error: 'invalid_grant' }, 400));
  });
}
/** L'applicazione intera con la libreria di accesso vera: sono simulati solo Keycloak e i servizi. */
export async function openSignedIn(path: string, plant: Plant, keycloak: Keycloak, state?: unknown) {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>((input, init) => String(input).startsWith(issuer) ? keycloak.transport(input, init) : plant.transport(input, init)));
  const manager = createUserManager(); const user = keycloak.user(state); await manager.storeUser(user); const callback = path === '/auth/callback';
  if (callback) { window.history.replaceState(null, '', `${path}?code=prova&state=prova`); vi.spyOn(manager, 'signinCallback').mockResolvedValue(user); }
  const leave = vi.spyOn(manager, 'signoutRedirect').mockResolvedValue(undefined); const enter = vi.spyOn(manager, 'signinRedirect').mockResolvedValue(undefined);
  const seen: { session?: Session } = {}; const Watch = () => { seen.session = useSession(); return null; };
  return { manager, leave, enter, seen, ...render(<StrictMode><AuthProvider userManager={manager} skipSigninCallback={!callback} onSigninCallback={cleanCallbackUrl}><SessionProvider manager={manager}><Watch /><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></SessionProvider></AuthProvider></StrictMode>) };
}
