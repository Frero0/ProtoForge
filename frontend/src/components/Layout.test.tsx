import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import { fakeSession } from '../test/session';
function start(value: Session, path = '/') {
  render(<SessionContext.Provider value={value}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></SessionContext.Provider>);
  return within(screen.getByRole('navigation', { name: 'Navigazione principale' })).getAllByRole('link').map(link => link.textContent);
}
describe('menu, intestazione e pagina iniziale secondo il ruolo', () => {
  const all = ['Inizio', 'Commesse', 'Macchine ferme', 'Qualità', 'Manutenzione', 'Diagnostica']; const none = 'Nessun ruolo che apre le pagine';
  it.each([[['production'], ['Inizio', 'Commesse', 'Macchine ferme', 'Diagnostica'], 'production'], [['quality'], ['Inizio', 'Qualità'], 'quality'],
    [['maintenance'], ['Inizio', 'Manutenzione'], 'maintenance'],
    [['quality', 'production', 'altro'], all.filter(label => label !== 'Manutenzione'), 'production, quality'], [['quality', 'maintenance', 'production'], all, 'maintenance, production, quality'], [['altro'], ['Inizio'], none], [['inventory'], ['Inizio'], none],
    [undefined, ['Inizio'], none]])('ruoli %j', (roles, links, label) => {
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
  it('la pagina iniziale porta Manutenzione alle macchine e Produzione alle macchine ferme', () => {
    start(fakeSession({ roles: ['maintenance'] })); expect(screen.getByRole('link', { name: 'Apri la manutenzione' })).toHaveAttribute('href', '/manutenzione');
    expect(screen.queryByRole('link', { name: 'Apri le macchine ferme' })).not.toBeInTheDocument(); expect(screen.queryByRole('link', { name: 'Apri i lotti da verificare' })).not.toBeInTheDocument(); cleanup();
    start(fakeSession({ roles: ['production'] }));
    expect(screen.getByRole('heading', { name: 'Produzione', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apri Commesse' })).toHaveAttribute('href', '/commesse');
    expect(screen.getByRole('link', { name: 'Apri Diagnostica' })).toHaveAttribute('href', '/diagnostica');
    expect(screen.getByRole('link', { name: 'Apri Macchine ferme' })).toHaveAttribute('href', '/macchine-ferme');
    expect(screen.queryByRole('link', { name: 'Apri la manutenzione' })).not.toBeInTheDocument();
  });
  it('dopo il login dalla pagina iniziale si torna alla pagina iniziale', async () => {
    start(fakeSession({ roles: ['quality'], state: { returnTo: '/' } }), '/auth/callback');
    expect(await screen.findByRole('link', { name: 'Apri i lotti da verificare' })).toBeInTheDocument();
  });
});
describe('fondo pagina', () => {
  afterEach(() => vi.unstubAllEnvs());
  it.each([[true, 'ProtoForge · Ambiente locale di sviluppo'], [false, 'ProtoForge']])('sviluppo %s: «%s»', (development, text) => {
    vi.stubEnv('DEV', development); start(fakeSession({ status: 'anonymous' })); expect(screen.getByRole('contentinfo').textContent).toBe(text);
  });
});
