import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { machinePath, maintenancePath } from '../routing';
import { openApp, pass } from '../test/app';
import { maintenanceData, Plant } from '../test/plant';
import { jsonResponse } from '../test/productionFixtures';
import { fakeSession } from '../test/session';
let plant: Plant;
const SAW = 'MC-SAW-01'; const report = { reason: 'BREAKDOWN', description: 'Lama rotta durante il taglio' }; const work = { workPerformed: 'Lama sostituita' };
const other = { reason: 'OTHER', description: 'Testo di un’altra persona' }; const otherWork = { workPerformed: 'Lavoro di un’altra persona' };
const button = (name: string | RegExp) => screen.getByRole('button', { name }); const click = (name: string | RegExp) => fireEvent.click(button(name));
const field = (label: string) => screen.getByLabelText<HTMLTextAreaElement>(label); const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });
const alert = () => screen.getByRole('alert'); const dialog = () => screen.queryByRole('dialog');
async function open(id = SAW, session = fakeSession({ roles: ['maintenance'] })) { const page = openApp(machinePath(id), plant, session); await pass(); return page; }
const fillStoppage = ({ reason, description } = report) => { type('Motivo', reason); type('Descrizione', description); };
async function sendStoppage(value = report, number = 1) { fillStoppage(value); click(`Registra il fermo ${number}`); click('Conferma fermo'); await pass(); }
async function sendRestoration({ workPerformed } = work, number = 1) { type('Lavoro svolto', workPerformed); click(`Registra il ripristino del fermo ${number}`); click('Conferma ripristino'); await pass(); }
const records = (id = SAW) => plant.history(id).stoppages; const sent = () => plant.commands();
beforeEach(() => { vi.useFakeTimers(); plant = new Plant(); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('elenco delle macchine', () => {
  it('mostra le cinque macchine, con il fermo aperto e il collegamento, e segue i cambiamenti da sola', async () => {
    plant.stop(SAW, { reason: 'BREAKDOWN', description: 'Prima riga\n  seconda' }); openApp(maintenancePath, plant); await pass();
    expect(screen.getAllByRole('article')).toHaveLength(5); const saw = screen.getByRole('article', { name: `Macchina ${SAW}` });
    expect(within(saw).getByRole('heading')).toHaveTextContent('MC-SAW-01 · Ferma'); expect(within(saw).getByRole('link')).toHaveAttribute('href', machinePath(SAW)); expect(saw).toHaveTextContent(/Fermo 1 · Guasto · dal .* UTC/);
    expect(within(saw).getByText((_text, element) => element?.textContent === 'Prima riga\n  seconda')).toBeInTheDocument(); expect(screen.getAllByText('· Disponibile', { exact: false })).toHaveLength(4);
    plant.restore(SAW); await pass(5000); expect(within(saw).getByRole('heading')).toHaveTextContent('Disponibile'); expect(saw).not.toHaveTextContent('Prima riga'); expect(sent()).toHaveLength(0);
  });
  it('conta macchine e ferme, e ogni scheda ha nome, stato e un solo collegamento', async () => {
    const total = () => screen.getByText(/^\d+ macchine$/).parentElement; plant.stop(SAW); openApp(maintenancePath, plant); await pass(); expect(total()).toHaveTextContent('5 macchine, 1 ferma');
    for (const card of screen.getAllByRole('article')) expect(within(card).getAllByRole('link')).toHaveLength(1); expect(screen.getByRole('article', { name: `Macchina ${SAW}` })).toHaveTextContent('Sega a nastro 1');
    plant.stop('MC-CNC-01'); await pass(5000); expect(total()).toHaveTextContent('5 macchine, 2 ferme'); plant.restore(SAW); plant.restore('MC-CNC-01'); await pass(5000); expect(total()).toHaveTextContent('5 macchine, nessuna ferma');
  });
  it('un elenco vuoto è fuori contratto: si segnala come risposta inattesa, senza dire che non ci sono macchine', async () => {
    for (let i = 0; i < 2; i++) plant.respond('GET', '/api/maintenance/machines', () => jsonResponse({ machines: [] })); openApp(maintenancePath, plant); await pass(); expect(alert()).toHaveTextContent('Manutenzione ha restituito una risposta inattesa.');
    expect(screen.queryByRole('article')).not.toBeInTheDocument(); expect(screen.queryByText(/nessuna ferma/)).not.toBeInTheDocument();
  });
});
describe('pagina della macchina', () => {
  it('disponibile: modulo di fermo con il prossimo numero; ferma: modulo di ripristino', async () => {
    await open(); expect(screen.getByRole('form', { name: 'Fermo 1' })).toBeInTheDocument(); expect(screen.getByText('Nessun fermo registrato.')).toBeInTheDocument(); expect(screen.queryByLabelText('Lavoro svolto')).not.toBeInTheDocument();
    plant.stop(SAW); await pass(5000); expect(screen.getByRole('form', { name: 'Ripristino del fermo 1' })).toBeInTheDocument(); expect(screen.queryByLabelText('Motivo')).not.toBeInTheDocument(); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('riepiloga il fermo aperto con gli stessi dati dello storico; ripristinato, il riepilogo sparisce', async () => {
    const text = 'Lama rotta\n  da sostituire'; const summary = () => screen.queryByRole('region', { name: 'Fermo aperto' }); await open(); expect(summary()).not.toBeInTheDocument();
    plant.stop(SAW, { reason: 'PLANNED_MAINTENANCE', description: text }); await pass(5000); const values = within(summary()!).getAllByRole('definition').map(item => item.textContent);
    expect(values).toEqual(['1', 'Manutenzione programmata', expect.stringMatching(/ UTC$/), text]); expect(within(screen.getByRole('main')).getByRole('listitem')).toHaveTextContent(values[2]!);
    plant.restore(SAW); await pass(5000); expect(summary()).not.toBeInTheDocument(); expect(sent()).toHaveLength(0);
  });
  it('lo storico parte dal fermo più recente, a pagine da 20, con motivo, testi e istanti', async () => {
    for (let n = 1; n <= 21; n++) { plant.stop(SAW, { reason: 'PLANNED_MAINTENANCE', description: `Descrizione ${n}` }); if (n < 21) plant.restore(SAW, { workPerformed: `Lavoro ${n}` }); }
    await open(); const items = () => within(screen.getByRole('list', { name: 'Fermi' })).getAllByRole('listitem'); expect(items()).toHaveLength(20);
    expect(items()[0]).toHaveTextContent(/^Fermo 21 · ApertoManutenzione programmata · dal .* UTCDescrizione 21$/); expect(items()[1]).toHaveTextContent(/^Fermo 20 · Ripristinato.*Descrizione 20Ripristinato il .* UTCLavoro 20$/);
    click('Successiva'); expect(items()).toHaveLength(1); expect(items()[0]).toHaveTextContent('Descrizione 1');
  });
  it('percorso completo secondo il dataset: fermo, ripristino, secondo numero', async () => {
    const [stop, restore] = [maintenanceData.examples.stoppageCommand, maintenanceData.examples.restorationCommand] as [typeof report, typeof work];
    await open(); await sendStoppage(stop); expect(sent()).toEqual([{ method: 'PUT', path: `/api/maintenance/machines/${SAW}/stoppages/1`, body: stop }]); expect(screen.getByRole('status')).toHaveTextContent('Registrato');
    expect(screen.getByRole('status')).toHaveTextContent('Produzione lo riceve con un breve ritardo.'); await sendRestoration(restore);
    expect(sent()[1]).toEqual({ method: 'PUT', path: `/api/maintenance/machines/${SAW}/stoppages/1/restoration`, body: restore }); expect(screen.getByRole('status')).toHaveTextContent('Il ripristino del fermo 1 di MC-SAW-01 è registrato.');
    expect(screen.getByRole('form', { name: 'Fermo 2' })).toBeInTheDocument(); expect(field('Descrizione')).toHaveValue(''); expect(records()).toHaveLength(1);
  });
  it('non afferma mai che Produzione ha ricevuto il fermo, neppure mentre l’evento viaggia', async () => {
    plant.delivery = false; await open(); await sendStoppage(); expect(plant.machineStoppages().machineStoppages).toHaveLength(0);
    const text = screen.getByRole('main').textContent; expect(text).toContain('con un breve ritardo'); expect(text).not.toMatch(/ha ricevuto|è stato ricevuto|ricevuto da|informata|aggiornata/i);
  });
});
describe('conferma', () => {
  it('mostra macchina, numero, motivo e testo com’è scritto; focus su Annulla; Annulla ed Esc non inviano e conservano il testo', async () => {
    const text = '  riga uno\n\tdue  '; await open(); fillStoppage({ ...report, description: text }); click('Registra il fermo 1');
    expect(dialog()).toHaveTextContent('Confermi il fermo 1 di MC-SAW-01?'); expect(within(dialog()!).getAllByRole('definition').map(item => item.textContent)).toEqual([SAW, '1', 'Guasto', text]);
    expect(button('Annulla')).toHaveFocus(); click('Annulla'); expect(dialog()).not.toBeInTheDocument(); expect(button('Registra il fermo 1')).toHaveFocus();
    click('Registra il fermo 1'); fireEvent.keyDown(button('Annulla'), { key: 'Escape' }); expect(dialog()).not.toBeInTheDocument(); expect(field('Descrizione')).toHaveValue(text); await pass(60000); expect(sent()).toHaveLength(0);
  });
  it('per il ripristino il motivo è quello del fermo aperto', async () => {
    plant.stop(SAW, { reason: 'PLANNED_MAINTENANCE', description: 'Filtri' }); await open(); type('Lavoro svolto', 'Filtri nuovi'); click(/^Registra il ripristino/);
    expect(within(dialog()!).getAllByRole('definition').map(item => item.textContent)).toEqual([SAW, '1', 'Manutenzione programmata', 'Filtri nuovi']); expect(button('Annulla')).toHaveFocus(); expect(sent()).toHaveLength(0);
  });
  it.each(['fermo', 'ripristino'])('doppio clic sulla conferma del %s: un solo invio', async kind => {
    if (kind === 'ripristino') plant.stop(SAW); await open(); if (kind === 'fermo') fillStoppage(); else type('Lavoro svolto', 'x'); click(/^Registra/);
    const confirm = button(`Conferma ${kind}`); act(() => { confirm.click(); confirm.click(); }); await pass(); expect(sent()).toHaveLength(1);
  });
  it('se il testo cambia o la situazione cambia, la conferma sparisce e non torna da sola', async () => {
    await open(); fillStoppage(); click('Registra il fermo 1'); type('Descrizione', 'Nuovo testo'); expect(dialog()).not.toBeInTheDocument();
    click('Registra il fermo 1'); plant.stop(SAW, other); await pass(5000); expect(dialog()).not.toBeInTheDocument(); expect(alert()).toHaveFocus(); plant.restore(SAW); await pass(5000); click('Usa il testo per il fermo 2');
    expect(dialog()).not.toBeInTheDocument(); expect(sent()).toHaveLength(0);
  });
  it('durante l’invio il modulo è bloccato', async () => {
    await open(); plant.silent('PUT', '/stoppages/1'); fillStoppage(); click('Registra il fermo 1'); click('Conferma fermo'); await pass(); expect(button('Registra il fermo 1')).toBeDisabled(); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('l’esito sta sotto il modulo che lo ha prodotto e passa sopra quando il modulo diventa quello successivo', async () => {
    const after = (a: HTMLElement, b: HTMLElement) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    await open(); plant.lostBefore('PUT', '/stoppages/1'); await sendStoppage(); expect(alert()).toHaveTextContent('Esito incerto'); expect(after(button('Registra il fermo 1'), alert())).toBe(true);
    click('Ripeti'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(after(screen.getByRole('status'), screen.getByRole('form', { name: 'Ripristino del fermo 1' }))).toBe(true); expect(sent()).toHaveLength(2);
  });
  it('chi scrive mentre l’invio è in corso non perde il focus quando arriva l’esito', async () => {
    await open(); const release = plant.slow('PUT', '/stoppages/1'); fillStoppage(); click('Registra il fermo 1'); click('Conferma fermo'); await pass(); const text = field('Descrizione'); text.focus(); type('Descrizione', 'Aggiunta');
    release(); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(field('Descrizione')).toBe(text); expect(text).toHaveFocus(); expect(text).toHaveValue('Aggiunta');
  });
  it('esito registrato: riceve il focus perso con la conferma', async () => { await open(); await sendStoppage(); expect(screen.getByRole('status')).toHaveFocus(); });
});
describe('testi secondo il contratto', () => {
  it.each([['', 'Scrivi la descrizione del fermo.'], [' \t\n ', 'Scrivi almeno un carattere'], ['a'.repeat(501), 'supera 500 caratteri'], ['🔩'.repeat(501), 'supera 500 caratteri'], ['a\0', 'non si può salvare'], ['\ud83d', 'non si può salvare']])(
    '%j: errore sul campo, focus, nessuna conferma', async (value, message) => {
      await open(); fillStoppage({ ...report, description: value }); click('Registra il fermo 1'); expect(field('Descrizione')).toHaveAccessibleDescription(expect.stringContaining(message)); expect(field('Descrizione')).toHaveFocus(); expect(field('Descrizione')).toBeInvalid();
      expect(dialog()).not.toBeInTheDocument(); await pass(); expect(sent()).toHaveLength(0);
    });
  it.each(['a'.repeat(500), '🔩'.repeat(500), '\u00a0', '  spazi e\na capo  '])('%j: inviato, mostrato e riconosciuto senza rifilature', async value => {
    await open(); expect(field('Descrizione')).not.toHaveAttribute('maxlength'); await sendStoppage({ ...report, description: value }); expect(sent()[0].body).toEqual({ ...report, description: value });
    expect(records()[0].description).toBe(value); expect([...within(screen.getByRole('main')).getByRole('listitem').querySelectorAll('p')].map(item => item.textContent)).toContain(value);
  });
  it('conta le emoji una volta e avvisa di non inserire dati personali; il motivo è obbligatorio', async () => {
    await open(); type('Descrizione', '🔩🔩'); expect(field('Descrizione')).toHaveAccessibleDescription('Da 1 a 500 caratteri, ora 2. Non inserire dati personali.');
    click('Registra il fermo 1'); expect(field('Motivo')).toHaveFocus(); expect(field('Motivo')).toHaveAccessibleDescription('Scegli il motivo.'); expect(sent()).toHaveLength(0);
  });
  it('stesse regole per il lavoro svolto', async () => { plant.stop(SAW); await open(); type('Lavoro svolto', ' \n'); click(/^Registra/); expect(field('Lavoro svolto')).toHaveAccessibleDescription(expect.stringContaining('Scrivi almeno un carattere')); expect(dialog()).not.toBeInTheDocument(); });
});
describe('sequenze con un’altra persona', () => {
  const once = () => screen.queryByRole('button', { name: 'Ripeti' }); const blockedText = (label: string, value: string, name: RegExp) => { expect(field(label)).toHaveValue(value); expect(button(name)).toBeDisabled(); };
  it('F1 al primo invio: conflitto, testo visibile e invio bloccato', async () => {
    await open(); plant.meanwhile('PUT', '/stoppages/1', () => plant.stop(SAW, other)); await sendStoppage(); expect(alert()).toHaveTextContent('Il fermo numero 1 è già registrato con un contenuto diverso. Non si può correggere.');
    blockedText('Descrizione', report.description, /^Registra il fermo 1/); expect(once()).not.toBeInTheDocument(); expect(records()).toMatchObject([other]); await pass(60000); expect(sent()).toHaveLength(1);
  });
  it('F1 dopo la comparsa di Ripeti: stesso invio, conflitto', async () => {
    await open(); plant.lostBefore('PUT', '/stoppages/1'); await sendStoppage(); expect(once()).toBeEnabled(); plant.meanwhile('PUT', '/stoppages/1', () => plant.stop(SAW, other)); click('Ripeti'); await pass();
    expect(alert()).toHaveTextContent('Il fermo numero 1 è già registrato'); blockedText('Descrizione', report.description, /^Registra il fermo 1/); expect(sent()).toHaveLength(2); expect(sent()[1]).toEqual(sent()[0]); expect(records()).toHaveLength(1);
  });
  it('F1 con rilettura fallita: l’invio resta bloccato anche se lo storico mostrato è vecchio', async () => {
    await open(); plant.meanwhile('PUT', '/stoppages/1', () => plant.stop(SAW, other)); plant.lostBefore('GET', '/stoppages'); await sendStoppage(); blockedText('Descrizione', report.description, /^Registra il fermo 1/); expect(screen.getByText(/Usa Aggiorna per leggere lo storico/)).toBeInTheDocument();
  });
  it('F2: fermo identico di un’altra persona: già registrato, uno solo nello storico', async () => {
    await open(); plant.meanwhile('PUT', '/stoppages/1', () => plant.stop(SAW, report)); await sendStoppage(); expect(screen.getByRole('status')).toHaveTextContent('Già registrato'); expect(screen.getByRole('status')).toHaveTextContent('era già registrato con lo stesso contenuto'); expect(records()).toHaveLength(1);
  });
  it('F3: registrato, risposta persa e già ripristinato: risulta registrato, senza Ripeti', async () => {
    await open(); plant.lostAfter('PUT', '/stoppages/1'); plant.meanwhile('GET', '/stoppages', () => plant.restore(SAW)); await sendStoppage(); expect(screen.getByRole('status')).toHaveTextContent('Risulta registrato'); expect(screen.getByRole('status')).toHaveTextContent('Risulta già ripristinato il');
    expect(once()).not.toBeInTheDocument(); expect(sent()).toHaveLength(1); expect(screen.getByRole('form', { name: 'Fermo 2' })).toBeInTheDocument(); expect(field('Descrizione')).toHaveValue('');
  });
  it('R1 al primo invio: conflitto, testo visibile e invio bloccato', async () => {
    plant.stop(SAW); await open(); plant.meanwhile('PUT', '/restoration', () => plant.restore(SAW, otherWork)); await sendRestoration(); expect(alert()).toHaveTextContent('Il ripristino del fermo numero 1 è già registrato con un contenuto diverso. Non si può correggere.');
    blockedText('Lavoro svolto', work.workPerformed, /^Registra il ripristino/); expect(screen.queryByRole('button', { name: /^Usa il testo/ })).not.toBeInTheDocument(); expect(records()[0].restoration).toMatchObject(otherWork); await pass(60000); expect(sent()).toHaveLength(1);
  });
  it('R1 dopo la comparsa di Ripeti: stesso invio, conflitto', async () => {
    plant.stop(SAW); await open(); plant.lostBefore('PUT', '/restoration'); await sendRestoration(); plant.meanwhile('PUT', '/restoration', () => plant.restore(SAW, otherWork)); click('Ripeti'); await pass();
    expect(alert()).toHaveTextContent('Il ripristino del fermo numero 1 è già registrato'); blockedText('Lavoro svolto', work.workPerformed, /^Registra il ripristino/); expect(sent()).toHaveLength(2); expect(sent()[1]).toEqual(sent()[0]);
  });
  it('R2: stesso ripristino e fermo 2 di un’altra persona: già registrato, poi il fermo 2 aperto', async () => {
    plant.stop(SAW); await open(); plant.meanwhile('PUT', '/restoration', () => { plant.restore(SAW, work); plant.stop(SAW, other); }); await sendRestoration(); expect(screen.getByRole('status')).toHaveTextContent('Già registrato');
    expect(screen.getByRole('form', { name: 'Ripristino del fermo 2' })).toBeInTheDocument(); expect(field('Lavoro svolto')).toHaveValue(''); expect(screen.getByRole('heading', { name: 'Fermo 2 · Aperto' })).toBeInTheDocument();
  });
  it('ripristino con risposta persa e fermo successivo già aperto: risulta registrato', async () => {
    plant.stop(SAW); await open(); plant.lostAfter('PUT', '/restoration'); plant.meanwhile('GET', '/stoppages', () => plant.stop(SAW, other)); await sendRestoration(); expect(screen.getByRole('status')).toHaveTextContent('Risulta registrato'); expect(sent()).toHaveLength(1);
  });
  it('B1: la bozza di un fermo resta, si blocca, non diventa un ripristino e poi serve per il fermo 2', async () => {
    await open(); fillStoppage(); plant.stop(SAW, other); await pass(5000); expect(alert()).toHaveTextContent('La situazione della macchina è cambiata'); blockedText('Descrizione', report.description, /^Registra il fermo 1/);
    expect(screen.queryByLabelText('Lavoro svolto')).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: /^Usa il testo/ })).not.toBeInTheDocument(); fireEvent.submit(screen.getByRole('form')); expect(dialog()).not.toBeInTheDocument();
    plant.restore(SAW); await pass(5000); blockedText('Descrizione', report.description, /^Registra il fermo 1/); click('Usa il testo per il fermo 2'); expect(field('Descrizione')).toHaveValue(report.description); expect(field('Motivo')).toHaveValue('BREAKDOWN'); expect(sent()).toHaveLength(0);
    click('Registra il fermo 2'); click('Conferma fermo'); await pass(); expect(records()).toMatchObject([other, report]);
  });
  it('B1, scarto: la bozza sparisce e compare il ripristino, vuoto', async () => {
    await open(); fillStoppage(); plant.stop(SAW, other); await pass(5000); click('Scarta il testo'); expect(field('Lavoro svolto')).toHaveValue(''); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('la bozza di un ripristino non diventa la descrizione del fermo successivo', async () => {
    plant.stop(SAW); await open(); type('Lavoro svolto', 'Lavoro mio'); plant.restore(SAW, otherWork); await pass(5000); blockedText('Lavoro svolto', 'Lavoro mio', /^Registra il ripristino del fermo 1/); expect(screen.queryByLabelText('Descrizione')).not.toBeInTheDocument();
    plant.stop(SAW, other); await pass(5000); click('Usa il testo per il ripristino del fermo 2'); expect(field('Lavoro svolto')).toHaveValue('Lavoro mio'); expect(button('Registra il ripristino del fermo 2')).toBeEnabled();
  });
});
describe('testo modificato dopo un esito incerto', () => {
  // La risposta e la rilettura si perdono: solo Aggiorna mostra che il primo invio era registrato.
  async function uncertain(kind: string) {
    if (kind === 'ripristino') plant.stop(SAW); await open(); plant.lostAfter('PUT', '/stoppages/1'); plant.lostBefore('GET', '/stoppages'); if (kind === 'fermo') await sendStoppage(); else await sendRestoration();
    expect(screen.getByRole('heading', { name: /^Esito incerto/ })).toBeInTheDocument();
  }
  const clarified = async () => { click('Aggiorna'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Risulta registrato'); };
  it.each([['fermo', 'Descrizione', report.description, /^Registra il fermo 1/, 'Lavoro svolto'], ['ripristino', 'Lavoro svolto', work.workPerformed, /^Registra il ripristino del fermo 1/, 'Descrizione']])(
    '%s: il testo modificato resta visibile, bloccato e si può scartare', async (kind, label, original, name, next) => {
      await uncertain(kind); type(label, `${original}, con una precisazione`); await clarified(); expect(field(label)).toHaveValue(`${original}, con una precisazione`); expect(button(name)).toBeDisabled(); expect(alert()).toHaveTextContent('che non si può più registrare');
      await pass(20000); expect(field(label)).toHaveValue(`${original}, con una precisazione`); expect(sent()).toHaveLength(1); click('Scarta il testo'); expect(field(next)).toHaveValue(''); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  it('fermo: basta un motivo diverso perché la bozza resti', async () => { await uncertain('fermo'); type('Motivo', 'OTHER'); await clarified(); expect(field('Motivo')).toHaveValue('OTHER'); expect(button(/^Registra il fermo 1/)).toBeDisabled(); });
  it.each([['fermo', 'Lavoro svolto'], ['ripristino', 'Descrizione']])('%s: il testo non modificato si scarta', async (kind, next) => { await uncertain(kind); await clarified(); expect(field(next)).toHaveValue(''); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); });
  it('testo modificato mentre l’invio è in corso: resta anche dopo la conferma del servizio', async () => {
    await open(); fillStoppage(); click('Registra il fermo 1'); click('Conferma fermo'); type('Descrizione', 'Aggiunta'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(field('Descrizione')).toHaveValue('Aggiunta'); expect(button(/^Registra il fermo 1/)).toBeDisabled();
  });
});
describe('rifiuti non raggiungibili dal modulo e lettura periodica', () => {
  it.each([['fermo', 'MACHINE_ALREADY_STOPPED', 'La macchina ha già un fermo aperto: il tuo non è stato registrato.'], ['fermo', 'STOPPAGE_NUMBER_UNEXPECTED', 'ora è atteso il numero'], ['ripristino', 'MACHINE_NOT_STOPPED', 'La macchina non ha un fermo aperto']])(
    '%s rifiutato con %s: messaggio, rilettura, nessun nuovo invio', async (kind, code, message) => {
      if (kind === 'ripristino') plant.stop(SAW); await open(); plant.problem('PUT', '/stoppages/1', code, maintenanceData); const reads = plant.count('GET'); if (kind === 'fermo') await sendStoppage(); else await sendRestoration();
      expect(alert()).toHaveTextContent(message); expect(plant.count('GET')).toBe(reads + 1); expect(once()).not.toBeInTheDocument(); await pass(60000); expect(sent()).toHaveLength(1);
    });
  const once = () => screen.queryByRole('button', { name: 'Ripeti' });
  it('la rilettura non azzera il modulo, non sposta il focus e non ripete l’annuncio', async () => {
    await open(); fillStoppage(); field('Descrizione').focus(); const form = field('Descrizione'); await pass(20000); expect(field('Descrizione')).toBe(form); expect(form).toHaveFocus(); expect(form).toHaveValue(report.description);
    click('Registra il fermo 1'); click('Conferma fermo'); await pass(); const status = screen.getByRole('status'); const html = status.innerHTML; type('Lavoro svolto', 'x'); field('Lavoro svolto').focus(); await pass(20000);
    expect(screen.getByRole('status')).toBe(status); expect(status.innerHTML).toBe(html); expect(field('Lavoro svolto')).toHaveFocus();
  });
  it('alla scadenza la lettura si ferma, il testo resta e l’accesso riporta qui', async () => {
    const { value } = await open(SAW, fakeSession({ roles: ['maintenance'], expiresAt: Date.now() / 1000 + 60, renewal: 'last' })); fillStoppage(); await pass(60000); const reads = plant.calls.length; await pass(60000); expect(plant.calls).toHaveLength(reads);
    expect(alert()).toHaveTextContent('Se stavi compilando un modulo, copia il testo: dopo l’accesso va ricompilato.'); expect(field('Descrizione')).toHaveValue(report.description); click('Accedi di nuovo'); expect(value.login).toHaveBeenCalledWith(machinePath(SAW));
  });
  it('descrizioni e lavoro svolto non finiscono in console, memoria del browser o indirizzi', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map(name => vi.spyOn(console, name)); const store = vi.spyOn(Storage.prototype, 'setItem'); await open(); await sendStoppage(); plant.lostBefore('PUT', '/restoration'); await sendRestoration();
    for (const log of [...logs, store]) for (const call of log.mock.calls) expect(JSON.stringify(call)).not.toMatch(/Lama/); expect(JSON.stringify(plant.calls.map(call => call.path))).not.toMatch(/Lama/); expect(window.location.href).not.toMatch(/Lama/);
  });
});
