import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { User } from 'oidc-client-ts';
import { App } from './App';
import { SessionContext, type Session } from './auth/SessionContext';
import { fakeToken } from './test/session';
function fixture(status: Session['status'], state?: unknown): Session {
  return { status, user: status === 'authenticated' ? new User({ access_token: fakeToken(['production']), token_type: 'Bearer', userState: state,
    profile: { sub: 'demo', name: 'Demo viewer', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } }) : null,
    message: '', login: vi.fn().mockResolvedValue(undefined), logout: vi.fn().mockResolvedValue(undefined),
    expire: vi.fn().mockResolvedValue(undefined), token: () => 'test-token', renewal: 'regular', renew: vi.fn() };
}
function start(path: string, value: Session) {
  return render(<SessionContext.Provider value={value}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></SessionContext.Provider>);
}
afterEach(() => vi.unstubAllGlobals());
describe('percorsi della base React', () => {
  it('mostra la pagina pubblica senza avviare un login automatico', () => {
    const value = fixture('anonymous'); start('/', value);
    expect(screen.getByRole('button', { name: 'Accedi con Keycloak' })).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled();
  });
  it('mostra una pagina non trovata con un ritorno interno', () => {
    const value = fixture('anonymous'); start('/inesistente', value);
    expect(screen.getByRole('heading', { name: 'Pagina non trovata' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Torna all’inizio' })).toHaveAttribute('href', '/'); expect(value.login).not.toHaveBeenCalled();
  });
  it('il callback in attesa non avvia un altro login', () => {
    const value = fixture('loading'); start('/auth/callback', value);
    expect(screen.getByRole('heading', { name: 'Accesso in corso' })).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled();
  });
  it('un callback senza sessione richiede un nuovo tentativo esplicito', () => {
    const value = fixture('anonymous'); start('/auth/callback', value);
    expect(screen.getByRole('heading', { name: 'Accesso non completato' })).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled();
  });
  it.each([[{ returnTo: '/diagnostica' }, 'Diagnostica di Produzione'], [{ returnTo: 'https://external.invalid' }, 'Il punto di partenza del laboratorio.']])('il callback autenticato torna a una pagina interna con stato %j', async (state, heading) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"service":"production"}', { status: 200 })));
    const value = fixture('authenticated', state); start('/auth/callback', value);
    await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument());
    expect(value.login).not.toHaveBeenCalled();
  });
  it('il 403 resta accesso negato e conserva la sessione', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 403 })));
    const value = fixture('authenticated'); start('/diagnostica', value);
    await waitFor(() => expect(screen.getByText(/Accesso negato/)).toBeInTheDocument());
    expect(value.expire).not.toHaveBeenCalled(); expect(value.login).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Esci' })).toBeInTheDocument();
  });
});
