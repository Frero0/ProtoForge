import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import { openApp } from '../test/app';
import { Plant } from '../test/plant';
import { fakeSession } from '../test/session';
import caliper from '../design/assets/caliper.svg';
import gear from '../design/assets/gear.svg';
import printer from '../design/assets/printer.svg';
import protoforge from '../design/assets/protoforge.svg';
/** Le pagine aperte leggono dal trasporto simulato: nessuna richiesta raggiunge i servizi avviati in locale. */
function start(value: Session, path = '/', plant = new Plant()) {
  openApp(path, plant, value);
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
    expect(screen.getByRole('navigation', { name: 'Navigazione principale' })).toBeInTheDocument();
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

describe('illustrazione della pagina iniziale', () => {
  const picture = () => screen.getByRole('main').querySelector('section img');
  it.each([[['production'], printer], [['quality'], caliper], [['maintenance'], gear], [['quality', 'maintenance'], printer]])('ruoli %j', (roles, image) => {
    start(fakeSession({ roles })); expect(picture()).toHaveAttribute('src', image); expect(picture()).toHaveAttribute('alt', '');
  });
  it('prima dell’accesso mostra il marchio', () => {
    render(<SessionContext.Provider value={fakeSession({ status: 'anonymous' })}><MemoryRouter><App /></MemoryRouter></SessionContext.Provider>);
    expect(picture()).toHaveAttribute('src', protoforge);
  });
});
describe('percorso nell’intestazione', () => {
  const id = '1e230650-4da9-4c06-9647-f41fd5062001', other = '9a950650-4da9-4c06-9647-f41fd5062001';
  const trail = () => within(screen.getByRole('navigation', { name: 'Percorso' })).getAllByRole('listitem')
    .map(item => { const link = within(item).queryByRole('link'); return link ? `${item.textContent} → ${link.getAttribute('href')}` : item.textContent; });
  const area = 'Produzione → /', orders = 'Commesse → /commesse', order = `Dettaglio commessa → /commesse/${id}`;
  it.each([
    ['production', '/', ['Produzione', 'Inizio']],
    ['production', '/commesse', [area, 'Commesse']],
    ['production', '/commesse/nuova', [area, orders, 'Nuova commessa']],
    ['production', `/commesse/${id}`, [area, orders, 'Dettaglio commessa']],
    ['production', `/commesse/${id}/lavorazioni`, [area, orders, order, 'Lavorazioni']],
    ['production', `/commesse/${id}/esiti`, [area, orders, order, 'Esiti e rilavorazioni']],
    ['production', `/commesse/${id}/riserve/${other}`, [area, orders, order, 'Riserva materiali']],
    ['production', '/macchine-ferme', [area, 'Macchine ferme']],
    ['production', '/diagnostica', [area, 'Diagnostica']],
    ['quality', '/', ['Qualità', 'Inizio']],
    ['quality', '/qualita', ['Qualità']],
    ['quality', `/qualita/commesse/${id}`, ['Qualità → /qualita', 'Lotto']],
    ['quality', `/qualita/commesse/${id}/pezzi/PF-026-P020`, ['Qualità → /qualita', `Lotto → /qualita/commesse/${id}`, 'Pezzo PF-026-P020']],
    ['maintenance', '/manutenzione', ['Manutenzione']],
    ['maintenance', '/manutenzione/macchine/MC-SAW-01', ['Manutenzione → /manutenzione', 'Macchina MC-SAW-01']],
    // Più ruoli: l'area non ha una pagina propria e resta testo.
    ['production,quality', '/', ['Area riservata', 'Inizio']],
    ['production,quality', `/commesse/${id}/esiti`, ['Produzione', orders, order, 'Esiti e rilavorazioni']],
    ['production,quality', `/qualita/commesse/${id}`, ['Qualità → /qualita', 'Lotto']],
    // Un'area che il menu non propone non offre collegamenti.
    ['quality', `/commesse/${id}/lavorazioni`, ['Produzione', 'Commesse', 'Dettaglio commessa', 'Lavorazioni']],
    ['production', `/qualita/commesse/${id}/pezzi/PF-026-P020`, ['Qualità', 'Lotto', 'Pezzo PF-026-P020']],
    ['altro', `/commesse/${id}/lavorazioni`, ['Produzione', 'Commesse']],
    // Indirizzi errati: nessun collegamento contiene l'identificativo non valido.
    ['production', '/commesse/non-valido/lavorazioni', [area, orders, 'ID non valido']],
    ['production', `/commesse/${id}/riserve/non-valido`, [area, orders, order, 'ID non valido']],
    ['quality', `/qualita/commesse/${id}/pezzi/p1`, ['Qualità → /qualita', `Lotto → /qualita/commesse/${id}`, 'ID non valido']],
    ['maintenance', '/manutenzione/macchine/mc-saw-01', ['Manutenzione → /manutenzione', 'ID non valido']],
    ['production', `/commesse/${id}/altro`, [area, orders, 'Pagina non trovata']],
  ])('%s su %s', (roles, path, expected) => {
    start(fakeSession({ roles: roles.split(',') }), path); expect(trail()).toEqual(expected);
    const current = within(screen.getByRole('navigation', { name: 'Percorso' })).getAllByRole('listitem').at(-1)!;
    expect(within(current).getByText(expected.at(-1)!)).toHaveAttribute('aria-current', 'page');
  });
  // La pagina e il percorso leggono lo stesso identificativo: il router decodifica ogni segmento una volta sola.
  it.each([
    ['production', `/commesse/%31${id.slice(1)}/lavorazioni`, 'Lavorazioni', [area, orders, order, 'Lavorazioni']],
    ['production', `/%63ommesse/${id}/%65siti`, 'Esiti e rilavorazioni', [area, orders, order, 'Esiti e rilavorazioni']],
    ['production', '/commesse/%6euova', 'Nuova commessa', [area, orders, 'Nuova commessa']],
    ['quality', `/qualita/commesse/%31${id.slice(1)}/pezzi/PF%2D026-P020`, 'Pezzo PF-026-P020', ['Qualità → /qualita', `Lotto → /qualita/commesse/${id}`, 'Pezzo PF-026-P020']],
    ['maintenance', '/manutenzione/macchine/MC%2DSAW-01', 'Macchina MC-SAW-01', ['Manutenzione → /manutenzione', 'Macchina MC-SAW-01']],
    // Decodifica impossibile, barra o a capo nell'identificativo, doppia codifica: non validi per entrambi.
    ['production', '/commesse/%E0%A4%A/lavorazioni', 'ID non valido', [area, orders, 'ID non valido']],
    ['production', `/commesse/%31${id.slice(1)}/riserve/%`, 'ID non valido', [area, orders, 'ID non valido']],
    ['production', `/commesse/${id}%2Fesiti`, 'ID non valido', [area, orders, 'ID non valido']],
    ['production', `/commesse/%2531${id.slice(1)}`, 'ID non valido', [area, orders, 'ID non valido']],
    ['quality', `/qualita/commesse/%31${id.slice(1)}/pezzi/PF-026-P020%0A`, 'ID non valido', ['Qualità → /qualita', `Lotto → /qualita/commesse/${id}`, 'ID non valido']],
    ['maintenance', '/manutenzione/macchine/MC%20SAW', 'ID non valido', ['Manutenzione → /manutenzione', 'ID non valido']],
  ])('%s su %s, codificato: la pagina è «%s»', (role, path, title, expected) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {}); // Il router segnala gli indirizzi che non riesce a decodificare.
    start(fakeSession({ roles: [role] }), path);
    expect(screen.getByRole('heading', { name: title, level: 1 })).toBeInTheDocument(); expect(trail()).toEqual(expected);
  });
  it('su più righe le aree dei collegamenti non si sovrappongono', () => {
    // jsdom non dispone gli elementi e Vitest non carica gli stili: si confrontano le misure scritte nei file.
    const styles = readFileSync('src/components/WorkspaceNavigation.module.css', 'utf8'), tokens = readFileSync('src/design/tokens.css', 'utf8');
    const rule = (selector: string) => styles.split(`\n${selector} {`)[1].split('}')[0]; const px = (text: string, pattern: RegExp) => Number(pattern.exec(text)![1]);
    const target = px(tokens, /--pf-target: (\d+)px/), line = px(rule('.location'), /14px\/(\d+)px/);
    expect(rule('.location a')).toContain('min-height: var(--pf-target)'); expect(target).toBeGreaterThanOrEqual(44);
    expect(rule('.location ol')).toContain(`gap: calc(var(--pf-target) - ${line}px) `);
  });
  it('le pagine aperte leggono dal trasporto simulato', async () => {
    const plant = new Plant(); start(fakeSession({ roles: ['maintenance'] }), '/manutenzione/macchine/MC-SAW-01', plant);
    await waitFor(() => expect(plant.calls.map(call => `${call.method} ${call.path}`)).toContain('GET /api/maintenance/machines/MC-SAW-01/stoppages'));
  });
  it('manca dove non c’è una voce del menu e prima dell’accesso', () => {
    start(fakeSession({ roles: ['production'] }), '/inesistente'); expect(screen.queryByRole('navigation', { name: 'Percorso' })).not.toBeInTheDocument(); cleanup();
    render(<SessionContext.Provider value={fakeSession({ status: 'anonymous' })}><MemoryRouter><App /></MemoryRouter></SessionContext.Provider>);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
  it('apre la sezione precedente e porta il focus al contenuto', () => {
    start(fakeSession({ roles: ['production'] }), '/commesse/nuova');
    const link = within(screen.getByRole('navigation', { name: 'Percorso' })).getByRole('link', { name: 'Commesse' });
    link.focus(); fireEvent.click(link);
    expect(screen.getByRole('heading', { name: 'Commesse', level: 1 })).toBeInTheDocument();
    expect(trail()).toEqual([area, 'Commesse']); expect(screen.getByRole('main')).toHaveFocus();
  });
});
