import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { User, type UserManager } from 'oidc-client-ts';
import { SessionProvider } from './SessionProvider';
import { useSession } from './SessionContext';
import { signedOut } from './signedOut';
const mocked = vi.hoisted(() => ({ auth: { user: null as User | null, isLoading: false, error: undefined } }));
vi.mock('react-oidc-context', () => ({ useAuth: () => mocked.auth }));
const manager = { clearStaleState: vi.fn().mockResolvedValue(undefined), signinRedirect: vi.fn().mockResolvedValue(undefined),
  signoutRedirect: vi.fn().mockResolvedValue(undefined), removeUser: vi.fn().mockResolvedValue(undefined), revokeTokens: vi.fn().mockResolvedValue(undefined) };
function Probe({ path }: { path: string }) {
  const session = useSession();
  return <><p>{session.status}</p><p>{session.message}</p><p>{session.token() ? 'token disponibile' : 'nessun token'}</p>
    <button onClick={() => { void session.expire(); void session.expire(); }}>401 concorrenti</button>
    <button onClick={() => void session.logout()}>Esci</button><button onClick={() => void session.login(path)}>Accedi</button></>;
}
function start(path = '/diagnostica') { return render(<SessionProvider manager={manager as unknown as UserManager}><Probe path={path} /></SessionProvider>); }
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))); manager.signoutRedirect.mockResolvedValue(undefined); manager.signinRedirect.mockResolvedValue(undefined);
  mocked.auth.user = new User({ access_token: 'test-access', id_token: 'test-id', token_type: 'Bearer', scope: 'openid',
    profile: { sub: 'demo', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } });
});
afterEach(() => vi.unstubAllGlobals());
describe('sessione senza Keycloak reale', () => {
  it('più 401 terminano la sessione una volta sola senza avviare login', async () => {
    start(); fireEvent.click(screen.getByText('401 concorrenti'));
    await waitFor(() => expect(manager.removeUser).toHaveBeenCalledOnce());
    expect(screen.getByText('ended')).toBeInTheDocument(); expect(screen.getByText('nessun token')).toBeInTheDocument();
    expect(manager.signinRedirect).not.toHaveBeenCalled();
  });
  it('il logout conserva id_token_hint per end-session e usa il ritorno esatto', async () => {
    start(); fireEvent.click(screen.getByText('Esci'));
    await waitFor(() => expect(manager.signoutRedirect).toHaveBeenCalledWith({ id_token_hint: 'test-id',
      post_logout_redirect_uri: 'http://localhost:5173/', state: { logout: true } }));
    expect(screen.getByText('nessun token')).toBeInTheDocument(); expect(manager.signinRedirect).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith('http://localhost:8180/realms/protoforge-local/.well-known/openid-configuration',
      expect.objectContaining({ credentials: 'omit', cache: 'no-store', signal: expect.any(AbortSignal) }));
    expect(vi.mocked(fetch).mock.invocationCallOrder[0]).toBeLessThan(manager.signoutRedirect.mock.invocationCallOrder[0]);
  });
  it.each(['offline', 'http'])('se Keycloak non risponde al controllo fresco (%s), chiude solo la sessione locale', async failure => {
    const request = vi.fn();
    if (failure === 'offline') request.mockRejectedValue(new Error('offline'));
    else request.mockResolvedValue(new Response('{}', { status: 503 }));
    vi.stubGlobal('fetch', request);
    start(); fireEvent.click(screen.getByText('Esci'));
    await waitFor(() => expect(screen.getByText(/Non è stato possibile confermare/)).toBeInTheDocument());
    expect(manager.removeUser).toHaveBeenCalledOnce();
    expect(manager.signoutRedirect).not.toHaveBeenCalled();
    expect(manager.signinRedirect).not.toHaveBeenCalled();
    expect(screen.getByText('ended')).toBeInTheDocument();
    expect(screen.getByText('nessun token')).toBeInTheDocument();
  });
  it('se il logout remoto fallisce pulisce comunque User e mostra un limite esplicito', async () => {
    manager.signoutRedirect.mockRejectedValueOnce(new Error('guasto controllato'));
    start(); fireEvent.click(screen.getByText('Esci'));
    await waitFor(() => expect(manager.removeUser).toHaveBeenCalledOnce());
    expect(screen.getByText(/Non è stato possibile confermare/)).toBeInTheDocument(); expect(screen.getByText('nessun token')).toBeInTheDocument();
  });
  it('login duplicati non provocano redirect concorrenti', async () => {
    start(); fireEvent.click(screen.getByText('Accedi')); fireEvent.click(screen.getByText('Accedi'));
    await waitFor(() => expect(manager.signinRedirect).toHaveBeenCalledOnce()); expect(manager.clearStaleState).toHaveBeenCalledOnce();
  });
  it('Keycloak spento prima del redirect rimane nella pagina con un messaggio', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    start(); fireEvent.click(screen.getByText('Accedi'));
    await waitFor(() => expect(screen.getByText(/Keycloak non è raggiungibile/)).toBeInTheDocument());
    expect(manager.signinRedirect).not.toHaveBeenCalled();
  });
  it('un errore di login rimane leggibile senza nuovi tentativi automatici', async () => {
    manager.signinRedirect.mockRejectedValueOnce(new Error('errore OAuth con dettagli non pubblici'));
    start(); fireEvent.click(screen.getByText('Accedi'));
    await waitFor(() => expect(screen.getByText(/Keycloak non è raggiungibile/)).toBeInTheDocument());
    expect(manager.signinRedirect).toHaveBeenCalledOnce(); expect(screen.queryByText(/dettagli non pubblici/)).not.toBeInTheDocument();
  });
});


describe('percorso inviato al login', () => {
  it.each(['/commesse', '/commesse/nuova', '/commesse/1e230650-4da9-4c06-9647-f41fd5062001'])('conserva %s nel redirect OIDC', async path => {
    start(path); fireEvent.click(screen.getByText('Accedi'));
    await waitFor(() => expect(manager.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: path } }));
  });
  it.each(['https://external.invalid', '//external.invalid', '/auth/callback', '/commesse/%2f'])('non propaga una destinazione estranea %s', async path => {
    start(path); fireEvent.click(screen.getByText('Accedi'));
    await waitFor(() => expect(manager.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: '/' } }));
  });
});

describe('ritorno da Keycloak dopo l’uscita', () => {
  it('lo dice a chi non è entrato, finché non accede di nuovo', async () => {
    mocked.auth.user = null; start(); expect(screen.queryByText(/Sei uscito/)).not.toBeInTheDocument(); act(() => signedOut.confirm());
    expect(screen.getByText('Sei uscito da ProtoForge e da Keycloak. Se sei entrato con un account esterno, per esempio Google o GitHub, quell’account resta aperto nel browser.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Accedi')); await waitFor(() => expect(manager.signinRedirect).toHaveBeenCalledOnce()); expect(screen.queryByText(/Sei uscito/)).not.toBeInTheDocument();
  });
});
