import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PF026, PFD005, Plant, specificationData } from '../test/plant';
import { elapse, openApp, pass } from '../test/app';
import { Keycloak, openSignedIn } from '../test/keycloak';
import { jsonResponse } from '../test/productionFixtures';
import { fakeSession } from '../test/session';
import { piecePath } from '../routing';
import type { Specification } from '../specification/model';
// Il riquadro della specifica nella pagina del pezzo: AC16-15 e AC16-16.
let plant: Plant; let hidden = false; const P1 = 'PF-DEMO-005-P001'; const path = piecePath(PFD005, P1); const now = Date.parse('2027-01-01T10:00:00Z');
const example = specificationData.examples.pfDemo005 as unknown as Specification;
const open = async (at = path, session = fakeSession({ roles: ['quality'] })) => { const page = openApp(at, plant, session); await pass(); return page; };
const asked = () => plant.count('GET', '/specification'); const pieces = () => plant.count('GET', '/pieces/');
const panel = () => screen.getByRole('region', { name: 'Specifica della commessa' }); const warning = () => screen.getByRole('region', { name: 'Specifica non disponibile' });
const retry = () => within(warning()).getByRole('button', { name: 'Riprova' }); const pick = (label: string) => fireEvent.click(screen.getByRole('radio', { name: label }));
const send = () => fireEvent.click(screen.getByRole('button', { name: /^Registra/ })); const notes = () => screen.getByLabelText('Note (facoltative)');
const values = (region: HTMLElement) => within(region).getAllByRole('term').map(term => [term.textContent, term.nextElementSibling!.textContent]);
const visibility = (value: boolean) => act(() => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); });
const leaveAndReturn = async () => { visibility(true); await pass(3000); visibility(false); await pass(); };
const before = (first: Element, second: Element) => !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
beforeEach(() => { vi.useFakeTimers({ now }); plant = new Plant(); plant.openLot(PFD005); hidden = false; vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('riquadro della specifica', () => {
  it.each([[PFD005, P1, 'pfDemo005'], [PF026, 'PF-026-P001', 'pf026']])('%s: mostra i valori come arrivano, tolleranze per prime, subito sopra il modulo', async (order, piece, name) => {
    plant.openLot(PF026); await open(piecePath(order, piece)); const expected = specificationData.examples[name] as unknown as Specification;
    expect(values(panel())).toEqual([['Tolleranze', expected.tolerances], ['Materiale', expected.materialCode], ['Titolo', expected.title], ['ID specifica', expected.specificationId], ['Revisione', String(expected.specificationRevision)]]);
    expect(panel().nextElementSibling).toBe(screen.getByRole('form', { name: 'Verifica numero 1' }));
  });
  it('conserva spazi e a capo, e non aggiunge separatori alla revisione', async () => {
    plant.respond('GET', '/specification', () => jsonResponse({ ...example, tolerances: 'Foro:  ±0,05 mm\nBordo: ±0,2 mm', specificationRevision: 12345 })); await open();
    expect(values(panel())[0][1]).toBe('Foro:  ±0,05 mm\nBordo: ±0,2 mm'); expect(values(panel())[4][1]).toBe('12345');
  });
  it('resta visibile senza modulo, per un pezzo respinto e per uno accettato', async () => {
    plant.inspect(PFD005, P1, 1, { outcome: 'REJECTED', defectCode: 'DIMENSION_OUT_OF_TOLERANCE' }); plant.inspect(PFD005, 'PF-DEMO-005-P002', 1, { outcome: 'ACCEPTED' });
    const page = await open(); expect(screen.queryByRole('form')).not.toBeInTheDocument(); expect(panel()).toHaveTextContent(example.tolerances); page.unmount();
    await open(piecePath(PFD005, 'PF-DEMO-005-P002')); expect(screen.queryByRole('form')).not.toBeInTheDocument(); expect(panel()).toHaveTextContent(example.tolerances);
  });
  it('in una riverifica precede il modulo e segue lo storico', async () => {
    plant.inspect(PFD005, P1, 1, { outcome: 'REJECTED', defectCode: 'OTHER' }); plant.decide(PFD005, P1, 1); plant.completeRework(PFD005, P1, 1); await open();
    expect(panel().nextElementSibling).toBe(screen.getByRole('form', { name: 'Verifica numero 2' })); expect(before(screen.getByRole('region', { name: 'Storico delle verifiche' }), panel())).toBe(true);
  });
  it('durante la prima lettura dice che sta leggendo, senza un secondo annuncio, e il modulo è già utilizzabile', async () => {
    const release = plant.slow('GET', '/specification'); await open(); expect(panel()).toHaveTextContent('Lettura della specifica…'); expect(screen.queryByRole('status')).not.toBeInTheDocument();
    pick('Accettato'); send(); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); release(); await pass(); expect(panel()).toHaveTextContent(example.tolerances); expect(asked()).toBe(1);
  });
  it.each([['di un’altra commessa', specificationData.examples.pf026], ['con un campo in più', { ...example, quote: {} }], ['senza tolleranze', { ...example, tolerances: '' }]])('una risposta %s non si mostra', async (_name, body) => {
    plant.respond('GET', '/specification', () => jsonResponse(body)); await open(); expect(warning()).toHaveTextContent('Qualità ha restituito una risposta inattesa.'); expect(screen.queryByText('Tolleranze')).not.toBeInTheDocument(); expect(screen.queryByText(/Supporto dimostrativo/)).not.toBeInTheDocument();
  });
});
describe('una sola lettura automatica (AC16-15)', () => {
  it.each([['riuscita', 'up'], ['fallita', 'stopped']] as const)('prima lettura %s: due letture del pezzo e due ritorni sulla scheda non ne aggiungono', async (_name, producer) => {
    plant.producer = producer; await open(); expect(asked()).toBe(1); const read = pieces(); await pass(5000); await pass(5000); expect(pieces()).toBe(read + 2); expect(asked()).toBe(1);
    await leaveAndReturn(); await leaveAndReturn(); expect(pieces()).toBe(read + 4); expect(asked()).toBe(1); await elapse(60000); expect(asked()).toBe(1);
    if (producer === 'stopped') { plant.producer = 'up'; await leaveAndReturn(); await elapse(60000); expect(warning()).toBeInTheDocument(); expect(asked()).toBe(1); }
  });
  it.each([['riuscita', 'up'], ['fallita', 'stopped']] as const)('prima lettura %s: due rinnovi del token non ne aggiungono', async (_name, producer) => {
    plant.producer = producer; const keycloak = new Keycloak('quality'); await openSignedIn(path, plant, keycloak); await pass(); expect(asked()).toBe(1); await elapse(600000); expect(keycloak.count('token')).toBe(2); expect(asked()).toBe(1);
  });
  it('se il token sta scadendo prima della lettura, parte una volta dopo il rinnovo', async () => {
    const keycloak = new Keycloak('quality'); keycloak.up = false; const release = plant.slow('GET', '/lot'); await openSignedIn(path, plant, keycloak); await pass(1); vi.setSystemTime(now + 285000); release(); await pass();
    expect(screen.getByRole('form')).toBeInTheDocument(); expect(asked()).toBe(0); expect(panel()).toHaveTextContent('Non ancora letta: serve una sessione valida.');
    keycloak.up = true; visibility(true); visibility(false); await elapse(10000); expect(keycloak.count('token')).toBeGreaterThan(0); expect(asked()).toBe(1); expect(panel()).toHaveTextContent(example.tolerances); await elapse(20000); expect(asked()).toBe(1);
  });
  it('senza lotto non si chiede; quando si apre si legge una volta', async () => {
    await open(piecePath(PF026, 'PF-026-P001')); await elapse(15000); await leaveAndReturn(); expect(asked()).toBe(0); expect(screen.queryByText(/^Specifica/)).not.toBeInTheDocument();
    plant.openLot(PF026); await pass(5000); expect(panel()).toHaveTextContent('±0,1 mm'); expect(asked()).toBe(1); await elapse(15000); await leaveAndReturn(); expect(asked()).toBe(1);
  });
  it('un pezzo che non appartiene alla commessa non fa chiedere la specifica', async () => { await open(piecePath(PFD005, 'PF-DEMO-005-P009')); await elapse(10000); expect(asked()).toBe(0); });
  it('«Aggiorna» e la registrazione di una verifica rileggono il pezzo, non la specifica', async () => {
    await open(); fireEvent.click(screen.getByRole('button', { name: 'Aggiorna' })); await pass(); pick('Accettato'); send(); await pass(); await pass(5000); expect(plant.count('PUT')).toBe(1); expect(asked()).toBe(1);
  });
  it('aprire un altro pezzo è una nuova apertura: una lettura', async () => {
    await open(); pick('Accettato'); send(); await pass(); fireEvent.click(screen.getByRole('link', { name: 'Verifica PF-DEMO-005-P002' })); await pass(); expect(panel()).toHaveTextContent(example.tolerances); expect(asked()).toBe(2);
  });
});
describe('specifica non disponibile (AC16-16)', () => {
  beforeEach(() => { plant.producer = 'stopped'; });
  it('spiega che la verifica si può registrare e la registra; la sessione non finisce', async () => {
    const { value } = await open(); const alert = screen.getByRole('alert'); expect(within(alert).getByRole('heading')).toHaveTextContent(/^Specifica non disponibile$/);
    expect(alert).toHaveTextContent('Produzione non ha fornito la specifica della commessa. La verifica si può registrare anche senza la specifica.'); expect(retry()).toBeEnabled();
    pick('Respinto'); fireEvent.change(screen.getByLabelText('Codice del difetto'), { target: { value: 'DIMENSION_OUT_OF_TOLERANCE' } }); send(); await pass();
    expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(plant.commands()).toHaveLength(1); expect(warning()).toBeInTheDocument(); expect(value.expire).not.toHaveBeenCalled();
  });
  it('si annuncia una volta per tentativo: le letture del pezzo non lo toccano, un nuovo fallimento è un avviso nuovo', async () => {
    await open(); const first = screen.getByRole('alert'); const changed = vi.fn(); const observer = new MutationObserver(changed); observer.observe(warning(), { childList: true, characterData: true, subtree: true, attributes: true });
    await elapse(15000); await leaveAndReturn(); expect(observer.takeRecords()).toHaveLength(0); expect(changed).not.toHaveBeenCalled(); observer.disconnect();
    const release = plant.slow('GET', '/specification'); fireEvent.click(retry()); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); expect(within(warning()).getByRole('status')).toHaveTextContent('Lettura in corso…');
    release(); await pass(); expect(screen.getAllByRole('alert')).toHaveLength(1); expect(screen.getByRole('alert')).not.toBe(first); expect(within(warning()).queryByRole('status')).not.toBeInTheDocument();
  });
  it('resta lo stesso avviso anche se il pezzo passa da respinto a da riverificare', async () => {
    plant.inspect(PFD005, P1, 1, { outcome: 'REJECTED', defectCode: 'OTHER' }); await open(); const alert = screen.getByRole('alert'); retry().focus(); const moved = vi.fn(); const observer = new MutationObserver(moved); observer.observe(warning().parentElement!.parentElement!, { childList: true });
    plant.decide(PFD005, P1, 1); plant.completeRework(PFD005, P1, 1); await pass(5000); expect(screen.getByRole('form', { name: 'Verifica numero 2' })).toBeInTheDocument(); expect(screen.getByRole('alert')).toBe(alert); expect(retry()).toHaveFocus();
    const nodes = [...observer.takeRecords(), ...moved.mock.calls.flatMap(([records]) => records as MutationRecord[])].flatMap(record => [...record.removedNodes, ...record.addedNodes]); expect(nodes.length).toBeGreaterThan(0); expect(nodes.some(node => node.contains(alert))).toBe(false); observer.disconnect();
  });
  it('«Riprova» parte una volta sola, mostra l’attesa e recupera la specifica senza perdere il focus', async () => {
    await open(); plant.producer = 'up'; const release = plant.slow('GET', '/specification'); const button = retry(); button.focus(); act(() => { button.click(); button.click(); }); fireEvent.click(button); await pass();
    expect(asked()).toBe(2); expect(button).toHaveAttribute('aria-disabled', 'true'); expect(button).toHaveFocus(); await elapse(5000); expect(asked()).toBe(2);
    release(); await pass(); expect(panel()).toHaveTextContent(example.tolerances); expect(panel()).toHaveFocus(); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); await elapse(60000); expect(asked()).toBe(2);
  });
  it('dopo un tentativo fallito «Riprova» si può usare di nuovo e tiene il focus', async () => {
    await open(); retry().focus(); for (const count of [2, 3]) { fireEvent.click(retry()); await pass(); expect(asked()).toBe(count); expect(retry()).toHaveFocus(); expect(retry()).not.toHaveAttribute('aria-disabled'); }
  });
  it('se la specifica arriva da sola non prende il focus; se la persona scrive, resta nelle note', async () => {
    await open(); plant.producer = 'up'; const release = plant.slow('GET', '/specification'); fireEvent.click(retry()); await pass(); pick('Respinto'); fireEvent.change(screen.getByLabelText('Codice del difetto'), { target: { value: 'DIMENSION_OUT_OF_TOLERANCE' } });
    notes().focus(); fireEvent.change(notes(), { target: { value: 'Quota A' } }); release(); await pass(); expect(panel()).toBeInTheDocument(); expect(notes()).toHaveFocus(); expect(notes()).toHaveValue('Quota A');
    expect(screen.getByRole('radio', { name: 'Respinto' })).toBeChecked(); expect(screen.getByLabelText('Codice del difetto')).toHaveValue('DIMENSION_OUT_OF_TOLERANCE');
  });
  it('alla prima lettura riuscita il focus non si sposta', async () => { plant.producer = 'up'; await open(); expect(panel()).toBeInTheDocument(); expect(document.body).toHaveFocus(); });
  it('bozza e fallimenti ripetuti: il modulo resta com’era', async () => {
    await open(); pick('Accettato'); fireEvent.change(notes(), { target: { value: 'Da controllare' } }); const field = notes(); fireEvent.click(retry()); await pass(); await elapse(10000);
    expect(notes()).toBe(field); expect(field).toHaveValue('Da controllare'); expect(screen.getByRole('radio', { name: 'Accettato' })).toBeChecked();
  });
  it('durante l’attesa si registra; il fallimento che arriva a comando in corso non lo tocca', async () => {
    await open(); const spec = plant.slow('GET', '/specification'); const put = plant.slow('PUT', '/inspections/'); fireEvent.click(retry()); pick('Accettato'); send(); await pass(); expect(screen.getByText(/^Invio in corso/)).toBeInTheDocument();
    spec(); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Specifica non disponibile'); expect(screen.getByText(/^Invio in corso/)).toBeInTheDocument(); expect(screen.getByRole('radio', { name: 'Accettato' })).toBeDisabled();
    put(); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(plant.count('PUT')).toBe(1); expect(screen.getByRole('alert')).toHaveTextContent('Specifica non disponibile');
  });
  it('un esito incerto della verifica si chiarisce come prima, con la specifica assente', async () => {
    await open(); plant.lostBefore('PUT', '/inspections/'); pick('Accettato'); send(); await pass(); expect(screen.getByRole('button', { name: 'Ripeti' })).toBeEnabled(); fireEvent.click(retry()); await pass(); expect(screen.getByRole('button', { name: 'Ripeti' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Ripeti' })); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(plant.count('PUT')).toBe(2);
  });
  it.each([['database di Qualità', () => jsonResponse(specificationData.examples.problems.DATABASE_UNAVAILABLE, 503, 'application/problem+json'), 'Il database di Qualità non è disponibile.'],
    ['proxy', () => new Response('', { status: 502, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } }), 'Qualità non è raggiungibile.'], ['rete', () => { throw new TypeError('rete'); }, 'Connessione a Qualità non riuscita.'],
    ['codice sconosciuto', () => jsonResponse({ type: 'about:blank', title: 'x', status: 503, code: 'ALTRO' }, 503, 'application/problem+json'), 'Qualità ha incontrato un problema.']])('guasto %s: stesso avviso, motivo diverso', async (_name, response, message) => {
      plant.respond('GET', '/specification', response); await open(); expect(screen.getByRole('alert')).toHaveTextContent('Specifica non disponibile'); expect(screen.getByRole('alert')).toHaveTextContent(message); expect(screen.getByRole('form')).toBeInTheDocument();
    });
  it('403: accesso negato, senza promettere la registrazione, e la sessione resta', async () => {
    plant.respond('GET', '/specification', () => jsonResponse({}, 403)); const { value } = await open(); expect(warning()).toHaveTextContent('Accesso negato.'); expect(warning()).not.toHaveTextContent('registrare'); expect(value.expire).not.toHaveBeenCalled();
  });
  it('con una sessione vera, un 503 non la chiude e un 401 di Qualità sì, con un solo avviso e la bozza conservata', async () => {
    const keycloak = new Keycloak('quality'); const { seen } = await openSignedIn(path, plant, keycloak); await pass(); expect(seen.session!.status).toBe('authenticated'); pick('Accettato'); fireEvent.change(notes(), { target: { value: 'In corso' } });
    plant.respond('GET', '/specification', () => new Response('{}', { status: 401 })); fireEvent.click(retry()); await pass(); expect(seen.session!.status).toBe('ended'); expect(screen.getAllByRole('alert')).toHaveLength(1); expect(screen.getByRole('alert')).toHaveTextContent('Sessione scaduta');
    expect(notes()).toHaveValue('In corso'); expect(panel()).toHaveTextContent('Non ancora letta: serve una sessione valida.'); const calls = plant.calls.length; await elapse(60000); await leaveAndReturn(); expect(plant.calls).toHaveLength(calls);
  });
  it('a sessione finita per altri motivi «Riprova» non si può usare', async () => {
    const { seen } = await openSignedIn(path, plant, new Keycloak('quality')); await pass(); plant.respond('GET', '/pieces/', () => new Response('{}', { status: 401 })); await pass(5000); expect(seen.session!.status).toBe('ended'); expect(retry()).toBeDisabled(); expect(asked()).toBe(1);
  });
});
