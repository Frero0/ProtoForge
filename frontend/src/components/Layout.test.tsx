import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import { fakeSession } from '../test/session';
function start(value: Session, path = '/') {
  render(<SessionContext.Provider value={value}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></SessionContext.Provider>);
  return within(screen.getByRole('navigation', { name: 'Navigazione principale' })).getAllByRole('link').map(link => link.textContent);
}
describe('menu, intestazione e pagina iniziale secondo il ruolo', () => {
  const all = ['Inizio', 'Commesse', 'Macchine ferme', 'Qualità', 'Manutenzione', 'Diagnostica']; const none = 'Nessun ruolo che apre le pagine';
  it.each([[['production'], ['Inizio', 'Commesse', 'Macchine ferme', 'Diagnostica'], 'Produzione'], [['quality'], ['Inizio', 'Qualità'], 'Qualità'],
    [['maintenance'], ['Inizio', 'Manutenzione'], 'Manutenzione'],
    [['quality', 'production', 'altro'], all.filter(label => label !== 'Manutenzione'), 'Produzione, Qualità'], [['quality', 'maintenance', 'production'], all, 'Manutenzione, Produzione, Qualità'], [['altro'], ['Inizio'], none], [['inventory'], ['Inizio'], none],
    [undefined, ['Inizio'], none]])('ruoli %j', (roles, links, label) => {
    expect(start(fakeSession({ roles }))).toEqual(links); expect(screen.getByText(label, { selector: 'small' })).toBeInTheDocument();
  });

  it('la pagina iniziale propone solo il lavoro del proprio ruolo', () => {
    start(fakeSession({ roles: ['quality'] }));
    expect(screen.getByRole('heading', { name: 'Qualità', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apri i lotti da verificare' })).toHaveAttribute('href', '/qualita');
    expect(screen.queryByRole('link', { name: 'Apri le commesse' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Apri la diagnostica' })).not.toBeInTheDocument();
  });
  it('la pagina iniziale porta Manutenzione alle macchine e Produzione alle macchine ferme', () => {
    start(fakeSession({ roles: ['maintenance'] }));
    expect(screen.getByRole('heading', { name: 'Manutenzione', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apri la manutenzione' })).toHaveAttribute('href', '/manutenzione');
    expect(screen.queryByRole('link', { name: 'Apri le macchine ferme' })).not.toBeInTheDocument(); expect(screen.queryByRole('link', { name: 'Apri i lotti da verificare' })).not.toBeInTheDocument(); cleanup();
    start(fakeSession({ roles: ['production'] }));
    expect(screen.getByRole('heading', { name: 'Produzione', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apri Commesse' })).toHaveAttribute('href', '/commesse');
    expect(screen.getByRole('link', { name: 'Apri Diagnostica' })).toHaveAttribute('href', '/diagnostica');
    expect(screen.getByRole('link', { name: 'Apri Macchine ferme' })).toHaveAttribute('href', '/macchine-ferme');
    expect(screen.queryByRole('link', { name: 'Apri la manutenzione' })).not.toBeInTheDocument();
  });
  it('riunisce i collegamenti operativi degli account con più ruoli', () => {
    start(fakeSession({ roles: ['quality', 'maintenance'] }));
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { name: 'Aree di lavoro', level: 1 })).toBeInTheDocument();
    expect(main.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/qualita', '/manutenzione']);
  });
  it('dopo il login dalla pagina iniziale si torna alla pagina iniziale', async () => {
    start(fakeSession({ roles: ['quality'], state: { returnTo: '/' } }), '/auth/callback');
    expect(await screen.findByRole('link', { name: 'Apri i lotti da verificare' })).toBeInTheDocument();
  });
});
describe('layout pubblico e transizioni della sessione', () => {
  const view = (value: Session) => <SessionContext.Provider value={value}><MemoryRouter><App /></MemoryRouter></SessionContext.Provider>;
  const signedIn = () => fakeSession({ roles: ['production'] });

  function expectPublicLayout() {
    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'ProtoForge' })).toHaveAttribute('href', '/');
    expect(header.queryByText('Persona demo')).not.toBeInTheDocument();
    expect(header.queryByText('Produzione')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Esci' })).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  }

  it.each(['loading', 'redirecting'] as const)('mostra uno stato neutro durante %s anche se è presente un utente', status => {
    render(view({ ...signedIn(), status }));
    expectPublicLayout();
    expect(screen.getByRole('status')).toHaveTextContent('Attendi il completamento dell’accesso…');
    expect(screen.queryByRole('button', { name: 'Accedi con Keycloak' })).not.toBeInTheDocument();
  });

  it('mostra il menu operativo solo dopo il login e torna al layout pubblico in uscita', () => {
    const anonymous = fakeSession({ status: 'anonymous' });
    const authenticated = signedIn();
    const { rerender } = render(view(anonymous));
    expectPublicLayout();
    expect(screen.getByRole('button', { name: 'Accedi con Keycloak' })).toBeEnabled();

    rerender(view(authenticated));
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Produzione', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Esci' })).toBeEnabled();

    rerender(view({ ...authenticated, status: 'redirecting' }));
    expectPublicLayout();
    rerender(view(anonymous));
    expectPublicLayout();
    expect(screen.getByRole('button', { name: 'Accedi con Keycloak' })).toBeEnabled();
  });

  it('nasconde il contesto del precedente account a sessione terminata', () => {
    render(view({ ...signedIn(), status: 'ended' }));
    expectPublicLayout();
    expect(screen.getByRole('button', { name: 'Accedi con Keycloak' })).toBeEnabled();
  });
});
