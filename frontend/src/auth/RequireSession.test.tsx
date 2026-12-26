import { MemoryRouter } from 'react-router';
import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { User } from 'oidc-client-ts';
import { RequireSession } from './RequireSession';
import { SessionContext, type Session } from './SessionContext';
function session(status: Session['status']): Session {
  return { status, user: status === 'authenticated' ? {} as User : null, message: '',
    login: vi.fn().mockResolvedValue(undefined), logout: vi.fn().mockResolvedValue(undefined),
    expire: vi.fn().mockResolvedValue(undefined), token: () => undefined, renewal: 'regular', renew: vi.fn() };
}
describe('guardia delle route', () => {
  it('avvia un solo login anonimo, anche con StrictMode', async () => {
    const value = session('anonymous');
    render(<StrictMode><MemoryRouter><SessionContext.Provider value={value}><RequireSession><p>Riservato</p></RequireSession></SessionContext.Provider></MemoryRouter></StrictMode>);
    await waitFor(() => expect(value.login).toHaveBeenCalledOnce());
    expect(screen.queryByText('Riservato')).not.toBeInTheDocument();
  });
  it.each(['loading', 'redirecting', 'ended', 'error'] as const)('non rilancia il login in stato %s', status => {
    const value = session(status);
    render(<MemoryRouter><SessionContext.Provider value={value}><RequireSession><p>Riservato</p></RequireSession></SessionContext.Provider></MemoryRouter>);
    expect(value.login).not.toHaveBeenCalled(); expect(screen.queryByText('Riservato')).not.toBeInTheDocument();
  });
  it('lascia passare una sessione autenticata senza decidere il ruolo per il servizio', () => {
    const value = session('authenticated');
    render(<MemoryRouter><SessionContext.Provider value={value}><RequireSession><p>Riservato</p></RequireSession></SessionContext.Provider></MemoryRouter>);
    expect(screen.getByText('Riservato')).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled();
  });
  it.each([['ended', true], ['redirecting', true], ['ended', false], ['redirecting', false]] as const)('pagina già aperta, stato %s: resta se la persona è ancora nota (%s), mai dopo l’uscita', (status, known) => {
    const tree = (value: Session) => <MemoryRouter><SessionContext.Provider value={value}><RequireSession><p>Riservato</p></RequireSession></SessionContext.Provider></MemoryRouter>;
    const page = render(tree(session('authenticated'))); const shown = screen.getByText('Riservato'); page.rerender(tree({ ...session(status), user: known ? {} as User : null }));
    if (known) { expect(screen.getByText('Riservato')).toBe(shown); expect(screen.getByRole('heading', { name: 'Sessione scaduta' })).toBeInTheDocument(); } else expect(screen.queryByText('Riservato')).not.toBeInTheDocument();
  });
});
