import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { User, type UserManager } from 'oidc-client-ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ auth: { user: null as User | null, isLoading: false, error: undefined } }));
vi.mock('react-oidc-context', () => ({ useAuth: () => mocked.auth }));

/** Gli indirizzi si decidono al caricamento del modulo: ogni caso lo ricarica come farebbe una pagina nuova. */
async function open(development: boolean, page: string) {
  vi.stubEnv('DEV', development); vi.stubGlobal('location', new URL(page)); vi.resetModules();
  const oidc = await import('./oidc'); const { SessionProvider } = await import('./SessionProvider'); const { useSession } = await import('./SessionContext');
  const manager = oidc.createUserManager();
  const enter = vi.spyOn(manager, 'signinRedirect').mockResolvedValue(undefined); const leave = vi.spyOn(manager, 'signoutRedirect').mockResolvedValue(undefined);
  vi.spyOn(manager, 'revokeTokens').mockResolvedValue(undefined);
  function Probe() {
    const session = useSession();
    return <><p>{session.message}</p><button onClick={() => void session.login('/commesse')}>Accedi</button><button onClick={() => void session.logout()}>Esci</button></>;
  }
  render(<SessionProvider manager={manager as unknown as UserManager}><Probe /></SessionProvider>);
  return { settings: manager.settings, enter, leave };
}
const local = { app: 'http://localhost:5173', issuer: 'http://localhost:8180/realms/protoforge-local', client: 'protoforge-frontend-local' };
const deployed = (origin: string) => ({ app: origin, issuer: `${origin}/identity/realms/protoforge`, client: 'protoforge-frontend' });
const cases: [string, boolean, string, ReturnType<typeof deployed>][] = [
  ['sviluppo', true, 'http://localhost:5173/commesse', local],
  ['sviluppo, da un’altra origine', true, 'http://127.0.0.1:5173/', local],
  ['build su HTTPS', false, 'https://localhost/commesse?x=1#y', deployed('https://localhost')],
  ['build a un altro indirizzo', false, 'http://127.0.0.1:18080/', deployed('http://127.0.0.1:18080')],
];

beforeEach(() => {
  mocked.auth.user = new User({ access_token: 'test-access', id_token: 'test-id', token_type: 'Bearer', scope: 'openid',
    profile: { sub: 'demo', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

describe.each(cases)('indirizzi: %s', (_name, development, page, expected) => {
  it('emittente, client e ritorni', async () => {
    const { settings } = await open(development, page);
    expect(settings).toMatchObject({ authority: expected.issuer, client_id: expected.client,
      redirect_uri: `${expected.app}/auth/callback`, post_logout_redirect_uri: `${expected.app}/` });
  });
  it.each(['Accedi', 'Esci'])('«%s» controlla l’emittente giusto prima di lasciare la pagina', async action => {
    const { enter, leave } = await open(development, page); fireEvent.click(screen.getByText(action));
    const left = action === 'Accedi' ? enter : leave; await waitFor(() => expect(left).toHaveBeenCalledOnce());
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([`${expected.issuer}/.well-known/openid-configuration`]);
    if (action === 'Esci') expect(leave).toHaveBeenCalledWith({ id_token_hint: 'test-id', post_logout_redirect_uri: `${expected.app}/`, state: { logout: true } });
  });
  it('se l’emittente non risponde non lascia la pagina', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('', { status: 404 }));
    const { enter } = await open(development, page); fireEvent.click(screen.getByText('Accedi'));
    await waitFor(() => expect(screen.getByText(/Keycloak non è raggiungibile/)).toBeInTheDocument()); expect(enter).not.toHaveBeenCalled();
  });
});
