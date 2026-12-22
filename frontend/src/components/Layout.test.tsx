import { render, screen, within } from '@testing-library/react';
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
  const all = ['Inizio', 'Commesse', 'Qualità', 'Diagnostica'];
  it.each([[['production'], ['Inizio', 'Commesse', 'Diagnostica'], 'production'], [['quality'], ['Inizio', 'Qualità'], 'quality'],
    [['quality', 'production', 'altro'], all, 'production, quality'], [['altro'], all, 'Nessun ruolo production o quality'],
    [undefined, all, 'Nessun ruolo production o quality']])('ruoli %j', (roles, links, label) => {
    expect(start(fakeSession({ roles }))).toEqual(links); expect(screen.getByText(label)).toBeInTheDocument();
  });
  it('senza accesso mostra tutte le voci e nessuna identità', () => {
    expect(start(fakeSession({ status: 'anonymous' }))).toEqual(all); expect(screen.queryByRole('button', { name: 'Esci' })).not.toBeInTheDocument();
  });
  it('la pagina iniziale propone solo il lavoro del proprio ruolo', () => {
    start(fakeSession({ roles: ['quality'] }));
    expect(screen.getByRole('link', { name: 'Apri i lotti da verificare' })).toHaveAttribute('href', '/qualita');
    expect(screen.queryByRole('link', { name: 'Apri le commesse' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Apri la diagnostica' })).not.toBeInTheDocument();
  });
  it('dopo il login dalla pagina iniziale si torna alla pagina iniziale', async () => {
    start(fakeSession({ roles: ['quality'], state: { returnTo: '/' } }), '/auth/callback');
    expect(await screen.findByRole('link', { name: 'Apri i lotti da verificare' })).toBeInTheDocument();
  });
});
