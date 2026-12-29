import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PF026, PFD005, Plant, qualityData } from '../test/plant';
import { openApp, pass } from '../test/app';
import { fakeSession } from '../test/session';
import { jsonResponse } from '../test/productionFixtures';
import { lotPath, piecePath } from '../routing';
let plant: Plant; let hidden = false;
const P = (n: number) => `PF-DEMO-005-P00${n}`; const button = (name: string | RegExp) => screen.getByRole('button', { name }); const click = (name: string | RegExp) => fireEvent.click(button(name));
const accept = (n: number, id = PFD005) => plant.inspect(id, P(n), 1, { outcome: 'ACCEPTED' }); const reject = (n: number, inspection = 1) => plant.inspect(PFD005, P(n), inspection, { outcome: 'REJECTED', defectCode: 'SURFACE_DEFECT' });
const rework = (n: number, inspection = 1) => { plant.decide(PFD005, P(n), inspection); plant.completeRework(PFD005, P(n), inspection); };
const pick = (label: string) => fireEvent.click(screen.getByRole('radio', { name: label }));
async function open(path: string) { const page = openApp(path, plant); await pass(); return page; }
const openPiece = (n: number) => open(piecePath(PFD005, P(n)));
const reads = () => plant.count('GET', '/api/quality/');
beforeEach(() => { vi.useFakeTimers(); plant = new Plant(); plant.openLot(PFD005); hidden = false; vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const visibility = (value: boolean) => act(() => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); });

describe('elenco dei lotti', () => {
  it('elenca i lotti e ne mostra uno nuovo da solo, senza ricaricare e senza comandi', async () => {
    await open('/qualita'); expect(screen.getAllByRole('article')).toHaveLength(1); expect(screen.getByRole('link', { name: 'PF-DEMO-005' })).toHaveAttribute('href', lotPath(PFD005));
    plant.openLot(PF026); await pass(5000); expect(screen.getByRole('link', { name: 'PF-026' })).toBeInTheDocument(); expect(plant.commands()).toHaveLength(0);
  });
  it('per ogni lotto mostra tutti i conteggi e un solo collegamento, e segnala i pezzi tornati dalla rilavorazione', async () => {
    plant.openLot(PF026); accept(1); reject(2); reject(3); rework(3); await open('/qualita'); const [first, second] = screen.getAllByRole('article');
    const counts = (lot: HTMLElement) => within(lot).getAllByRole('term').map(term => `${term.textContent} ${term.nextElementSibling!.textContent}`);
    expect(first).toHaveAccessibleName('Lotto PF-DEMO-005'); expect(counts(first)).toEqual(['Pezzi 5', 'Da verificare 2', 'Da riverificare 1', 'Accettati 1', 'Respinti 1']); expect(first).toHaveTextContent('1 pezzo rilavorato da riverificare');
    expect(second).toHaveAccessibleName('Lotto PF-026'); expect(counts(second)).toEqual(['Pezzi 20', 'Da verificare 20', 'Da riverificare 0', 'Accettati 0', 'Respinti 0']); expect(second).not.toHaveTextContent('rilavorat');
    for (const lot of [first, second]) expect(within(lot).getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('2 lotti')).toBeInTheDocument(); reject(4); rework(4); await pass(5000); expect(first).toHaveTextContent('2 pezzi rilavorati da riverificare'); expect(plant.commands()).toHaveLength(0);
  });
  it('un elenco vuoto non è un errore e la lettura continua', async () => {
    plant = new Plant(); await open('/qualita'); expect(screen.getByText(/Nessun lotto da verificare/)).toBeInTheDocument(); const before = reads(); await pass(10000); expect(reads()).toBe(before + 2);
  });
  it('403: accesso negato, sessione conservata, lettura ferma', async () => {
    for (let i = 0; i < 2; i++) plant.respond('GET', 'lots', () => jsonResponse({}, 403)); const { value } = await open('/qualita');
    expect(screen.getByRole('alert')).toHaveTextContent('Accesso negato. Il tuo account non ha il ruolo richiesto.'); const before = reads(); await pass(120000); expect(reads()).toBe(before); expect(value.expire).not.toHaveBeenCalled();
  });
  it.each([['proxy', () => new Response('', { status: 502, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } }), 'Qualità non è raggiungibile.'],
    ['database', () => jsonResponse(qualityData.examples.problems.DATABASE_UNAVAILABLE, 503, 'application/problem+json'), 'Il database di Qualità non è disponibile.']])('guasto %s: nomina Qualità, conserva i dati e riprende', async (_name, response, message) => {
      await open('/qualita'); plant.respond('GET', 'lots', response); await pass(5000); const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(message); expect(alert).not.toHaveTextContent('Produzione'); expect(screen.getByRole('link', { name: 'PF-DEMO-005' })).toBeInTheDocument();
      await pass(9999); expect(screen.getByRole('alert')).toBeInTheDocument(); await pass(1); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
describe('lotto e scelta del pezzo', () => {
  it('lotto non aperto: attesa spiegata, poi compare da solo', async () => {
    await open(lotPath(PF026)); expect(screen.getByRole('status')).toHaveTextContent('Il lotto non è ancora aperto'); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    plant.openLot(PF026); await pass(5000); expect(screen.getByRole('heading', { name: 'Lotto PF-026' })).toBeInTheDocument(); expect(screen.queryByText(/non è ancora aperto/)).not.toBeInTheDocument();
  });
  it('propone il primo mai verificato, mette in alto i pezzi da riverificare e riconosce quelli già verificati', async () => {
    accept(1); reject(3); rework(3); reject(4); await open(lotPath(PFD005)); expect(screen.getByLabelText('Numero del pezzo')).toHaveValue('2'); expect(button(`Apri ${P(2)}`)).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Pezzi da riverificare' })).getByRole('link', { name: P(3) })).toHaveAttribute('href', piecePath(PFD005, P(3))); expect(screen.getByText(/Un pezzo respinto attende/)).toBeInTheDocument();
    accept(2); await pass(5000); expect(screen.getByLabelText('Numero del pezzo')).toHaveValue('5');
  });
  it('la lettura periodica non cambia il numero scritto, non sposta il focus e segnala il pezzo verificato da altri', async () => {
    await open(lotPath(PFD005)); const input = screen.getByLabelText('Numero del pezzo'); input.focus(); fireEvent.change(input, { target: { value: '4' } }); expect(screen.getByText(/mai verificato/)).toBeInTheDocument();
    accept(4); await pass(5000); expect(input).toHaveValue('4'); expect(input).toHaveFocus(); expect(screen.getByText(/già verificato, accettato/)).toBeInTheDocument();
  });
  it('un numero fuori intervallo resta nel campo con un errore', async () => {
    await open(lotPath(PFD005)); const input = screen.getByLabelText('Numero del pezzo'); fireEvent.change(input, { target: { value: '6' } }); click('Apri il pezzo');
    expect(input).toHaveAttribute('aria-invalid', 'true'); expect(input).toHaveFocus(); expect(screen.getByText('Inserisci un numero intero da 1 a 5.')).toBeInTheDocument();
  });
  it('con la quantità massima la pagina resta corta e apre l’ultimo pezzo', async () => {
    const id = '6e230650-4da9-4c06-9647-f41fd5062006'; plant.add(id, 'PF-MAX', 2147483647, ['CUT']); plant.openLot(id); plant.inspect(id, 'PF-MAX-P0000000001', 1, { outcome: 'ACCEPTED' }); await open(lotPath(id));
    expect(screen.getByLabelText('Numero del pezzo')).toHaveValue('2'); expect(screen.getAllByRole('listitem').length).toBeLessThan(5); fireEvent.change(screen.getByLabelText('Numero del pezzo'), { target: { value: '2147483647' } });
    click('Apri PF-MAX-P2147483647'); await pass(); expect(screen.getByRole('heading', { name: 'Pezzo PF-MAX-P2147483647' })).toBeInTheDocument();
  });
  it('mostra i pezzi verificati a pagine e conserva la pagina scelta', async () => {
    const id = '6e230650-4da9-4c06-9647-f41fd5062006'; plant.add(id, 'PF-100', 100, ['CUT']); plant.openLot(id); const inspect = (n: number) => plant.inspect(id, `PF-100-P${String(n).padStart(3, '0')}`, 1, { outcome: 'ACCEPTED' });
    for (let n = 1; n <= 25; n++) inspect(n); await open(lotPath(id)); const list = () => within(screen.getByRole('list', { name: 'Pezzi già verificati' })).getAllByRole('listitem'); expect(list()).toHaveLength(20);
    click('Successiva'); expect(list()).toHaveLength(5); inspect(26); await pass(5000); expect(list()).toHaveLength(6); expect(screen.getByText('Pagina 2 di 2')).toBeInTheDocument();
  });
  it('mostra codice, conteggi e stato di ogni pezzo, con un solo collegamento per riga alla sua verifica', async () => {
    accept(1); reject(2); reject(3); rework(3); await open(lotPath(PFD005)); expect(screen.getByRole('heading', { level: 1, name: 'Lotto PF-DEMO-005' })).toBeInTheDocument();
    expect(screen.getAllByRole('term').map(term => `${term.textContent} ${term.nextElementSibling!.textContent}`)).toEqual(['Pezzi 5', 'Da verificare 2', 'Da riverificare 1', 'Accettati 1', 'Respinti 1']);
    const rows = within(screen.getByRole('list', { name: 'Pezzi già verificati' })).getAllByRole('listitem'); expect(rows.map(row => within(row).getAllByRole('link').map(link => link.getAttribute('href')))).toEqual([1, 2, 3].map(n => [piecePath(PFD005, P(n))]));
    ['Accettato · verifiche: 1', 'Respinto, attende Produzione · verifiche: 1', 'Da riverificare · verifiche: 1'].forEach((text, index) => expect(rows[index]).toHaveTextContent(text)); expect(plant.commands()).toHaveLength(0);
  });
  it('dopo una verifica ricorda l’ultima registrata', async () => {
    accept(1); openApp(lotPath(PFD005), plant, undefined, { lastInspection: { pieceId: P(1), inspectionNumber: 1, outcome: 'ACCEPTED' } }); await pass(); expect(screen.getByText(/Ultima verifica registrata/)).toHaveTextContent(`Ultima verifica registrata: ${P(1)} accettato (verifica 1).`);
  });
  it('si ferma quando il lotto è tutto accettato', async () => {
    for (const n of [1, 2, 3, 4]) accept(n); await open(lotPath(PFD005)); accept(5); await pass(5000); expect(screen.getByText('Tutti i pezzi del lotto sono accettati.')).toBeInTheDocument();
    const before = reads(); await pass(60000); visibility(true); visibility(false); await pass(60000); expect(reads()).toBe(before); expect(screen.queryByLabelText('Numero del pezzo')).not.toBeInTheDocument();
  });
  it('gli avvisi non si ripetono: con gli stessi dati la rilettura non modifica le zone annunciate', async () => {
    await open(lotPath(PF026)); const changed = vi.fn(); const observer = new MutationObserver(changed); observer.observe(screen.getByRole('status'), { childList: true, characterData: true, subtree: true, attributes: true });
    const before = reads(); await pass(15000); expect(reads()).toBe(before + 3); expect(observer.takeRecords()).toHaveLength(0); expect(changed).not.toHaveBeenCalled(); observer.disconnect();
  });
});
describe('verifica di un pezzo', () => {
  it('registra con 201, propone il successivo e porta con sé l’ultimo esito', async () => {
    await openPiece(1); pick('Accettato'); click(`Registra ${P(1)} come accettato`); await pass(); const status = screen.getByRole('status'); expect(within(status).getByRole('heading')).toHaveTextContent(/^Registrato$/);
    expect(status).toHaveTextContent(`${P(1)} accettato alla verifica 1.`); expect(plant.commands()).toEqual([{ method: 'PUT', path: `/api/quality/work-orders/${PFD005}/pieces/${P(1)}/inspections/1`, body: { outcome: 'ACCEPTED' } }]);
    fireEvent.click(within(status).getByRole('link', { name: `Verifica ${P(2)}` })); await pass(); expect(screen.getByRole('heading', { name: `Pezzo ${P(2)}` })).toBeInTheDocument();
    expect(screen.getByText(/Ultima verifica registrata/)).toHaveTextContent(`${P(1)} accettato (verifica 1)`); expect(screen.getByRole('radio', { name: 'Accettato' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('link', { name: 'Torna al lotto' })); await pass(); expect(screen.getByText(/Ultima verifica registrata/)).toBeInTheDocument();
  });
  it('200 si mostra come già registrata, distinta dal 201', async () => {
    await openPiece(1); accept(1); pick('Accettato'); click(/^Registra/); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Già registrato'); expect(plant.order(PFD005).pieces.size).toBe(1);
  });
  it('respinto: codice difetto obbligatorio, note con avviso sui dati personali, storico', async () => {
    await openPiece(2); click('Registra la verifica di PF-DEMO-005-P002'); expect(screen.getByText('Scegli l’esito.')).toBeInTheDocument(); expect(screen.getByRole('radio', { name: 'Accettato' })).toHaveFocus();
    pick('Respinto'); click(`Registra ${P(2)} come respinto`); expect(screen.getByLabelText('Codice del difetto')).toHaveFocus(); expect(plant.commands()).toHaveLength(0); expect(screen.getByLabelText('Note (facoltative)')).toHaveAccessibleDescription(/Non inserire dati personali/);
    fireEvent.change(screen.getByLabelText('Codice del difetto'), { target: { value: 'SURFACE_DEFECT' } }); fireEvent.change(screen.getByLabelText('Note (facoltative)'), { target: { value: 'Graffio' } }); click(`Registra ${P(2)} come respinto`); await pass();
    expect(plant.commands()[0].body).toEqual({ outcome: 'REJECTED', defectCode: 'SURFACE_DEFECT', notes: 'Graffio' }); expect(screen.getByText('Graffio')).toBeInTheDocument(); expect(screen.getByText(/La rilavorazione la decide Produzione/)).toBeInTheDocument();
  });
  it('doppio clic: un solo invio, successo solo dopo la risposta', async () => {
    await openPiece(1); const release = plant.slow('PUT', 'inspections'); pick('Accettato'); const send = button(/^Registra/); act(() => { send.click(); send.click(); }); await pass(); expect(plant.count('PUT')).toBe(1); expect(screen.queryByText('Registrato')).not.toBeInTheDocument();
    release(); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(plant.count('PUT')).toBe(1);
  });
  it('nessun esito preselezionato, conteggi del lotto completi e avviso accanto al pulsante', async () => {
    accept(1); reject(2); await openPiece(3); for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked(); expect(button(/^Registra/)).toHaveAccessibleDescription('Una verifica registrata non può essere modificata.');
    const lot = screen.getByRole('region', { name: 'Lotto PF-DEMO-005' }); expect(within(lot).getAllByRole('term').map(term => `${term.textContent} ${term.nextElementSibling!.textContent}`)).toEqual(['Pezzi 5', 'Da verificare 3', 'Da riverificare 0', 'Accettati 1', 'Respinti 1']);
  });
  it('durante l’invio i campi sono fermi; dopo un esito incerto tornano com’erano', async () => {
    await openPiece(1); let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }); plant.once('PUT', 'inspections', async () => { await gate; throw new TypeError('rete'); }); pick('Respinto'); fireEvent.change(screen.getByLabelText('Codice del difetto'), { target: { value: 'OTHER' } }); const notes = screen.getByLabelText('Note (facoltative)'); fireEvent.change(notes, { target: { value: 'Prima riga\nSeconda riga' } });
    const fields = [...screen.getAllByRole('radio'), screen.getByLabelText('Codice del difetto'), notes]; click(/^Registra/); await pass(); for (const field of fields) expect(field).toBeDisabled(); expect(screen.getByRole('status')).toHaveTextContent('Invio in corso');
    release(); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Esito incerto'); for (const field of fields) expect(field).toBeEnabled(); expect(notes).toHaveValue('Prima riga\nSeconda riga'); expect(screen.getByRole('radio', { name: 'Respinto' })).toBeChecked();
    click('Ripeti'); await pass(); expect(plant.commands().at(-1)!.body).toEqual({ outcome: 'REJECTED', defectCode: 'OTHER', notes: 'Prima riga\nSeconda riga' }); expect(within(screen.getByRole('region', { name: 'Storico delle verifiche' })).getByText(/Prima riga/).textContent).toBe('Prima riga\nSeconda riga');
  });
  it('un respingimento registrato è una registrazione riuscita, distinta dall’esito del pezzo', async () => {
    await openPiece(2); pick('Respinto'); fireEvent.change(screen.getByLabelText('Codice del difetto'), { target: { value: 'OTHER' } }); click(/^Registra/); await pass(); const status = screen.getByRole('status');
    expect(within(status).getByRole('heading')).toHaveTextContent(/^Registrato$/); expect(status).toHaveTextContent('Esito della verifica 1 Pezzo respinto'); expect(status).toHaveFocus(); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('lo storico segue il modulo alla prima verifica e lo precede in una riverifica', async () => {
    const historyFirst = () => !!(screen.getByRole('region', { name: 'Storico delle verifiche' }).compareDocumentPosition(screen.getByRole('form', { name: /^Verifica numero/ })) & Node.DOCUMENT_POSITION_FOLLOWING);
    await openPiece(2); expect(historyFirst()).toBe(false); reject(2); rework(2); await pass(5000); expect(historyFirst()).toBe(true);
  });
  it('seconda e terza verifica dello stesso pezzo, dopo due rilavorazioni', async () => {
    reject(2); await openPiece(2); expect(screen.queryByRole('radio')).not.toBeInTheDocument(); rework(2); await pass(5000); expect(screen.getByRole('heading', { name: 'Verifica numero 2' })).toBeInTheDocument();
    pick('Respinto'); fireEvent.change(screen.getByLabelText('Codice del difetto'), { target: { value: 'OTHER' } }); click(/^Registra/); await pass(); rework(2, 2); await pass(5000);
    expect(screen.getByRole('heading', { name: 'Verifica numero 3' })).toBeInTheDocument(); pick('Accettato'); click(/^Registra/); await pass(); expect(screen.getByText('Accettato', { selector: 'p strong' })).toBeInTheDocument();
    expect(plant.commands().map(call => call.path.split('/').at(-1))).toEqual(['2', '3']); expect(plant.order(PFD005).pieces.size).toBe(1);
  });
  it.each([['LOT_NOT_OPEN', 'la verifica non è stata registrata'], ['INSPECTION_CONFLICT', 'già registrata con un contenuto diverso'], ['PIECE_ALREADY_ACCEPTED', 'Il pezzo è già accettato'],
    ['REWORK_NOT_COMPLETED', 'si riverifica dopo la rilavorazione'], ['INSPECTION_NUMBER_UNEXPECTED', 'ora è attesa la verifica numero']])('spiega il 409 %s e rilegge senza ripetere', async (code, message) => {
      await openPiece(1); plant.problem('PUT', 'inspections', code, qualityData); pick('Accettato'); const before = reads(); click(/^Registra/); await pass(); expect(screen.getByRole('alert')).toHaveTextContent(message); expect(reads()).toBe(before + 2);
      await pass(30000); expect(plant.count('PUT')).toBe(1);
    });
  it('la lettura periodica non azzera il modulo; se il pezzo cambia, la bozza non si può inviare per sbaglio', async () => {
    await openPiece(2); pick('Accettato'); const notes = screen.getByLabelText('Note (facoltative)'); notes.focus(); fireEvent.change(notes, { target: { value: 'Da controllare' } }); await pass(15000);
    expect(notes).toHaveValue('Da controllare'); expect(notes).toHaveFocus(); expect(screen.getByRole('radio', { name: 'Accettato' })).toBeChecked();
    reject(2); await pass(5000); expect(screen.getByRole('alert')).toHaveTextContent('compilato per la verifica 1'); expect(button(/^Registra/)).toBeDisabled(); expect(notes).toHaveValue('Da controllare');
    rework(2); await pass(5000); fireEvent.click(button('Usa il modulo per la verifica 2')); click(/^Registra/); await pass(); expect(plant.commands()).toEqual([expect.objectContaining({ path: expect.stringMatching(/inspections\/2$/), body: { outcome: 'ACCEPTED', notes: 'Da controllare' } })]);
  });
  it('una lettura partita prima del comando non riporta indietro il pezzo', async () => {
    await openPiece(1); const release = plant.slow('GET', `pieces/${P(1)}`); await pass(5000); pick('Accettato'); click(/^Registra/); await pass(); release(); await pass(); expect(screen.getByText('Accettato', { selector: 'p strong' })).toBeInTheDocument();
  });
  it('un pezzo accettato non ferma la lettura; una lettura non avvia mai un comando', async () => {
    accept(1); await openPiece(1); const before = reads(); await pass(10000); expect(reads()).toBe(before + 4); expect(plant.commands()).toHaveLength(0); expect(screen.getByRole('link', { name: `Verifica ${P(2)}` })).toBeInTheDocument();
  });
  it('un pezzo che non appartiene alla commessa ferma la lettura', async () => {
    await open(piecePath(PFD005, 'PF-DEMO-005-P009')); expect(screen.getByRole('alert')).toHaveTextContent('Questo pezzo non appartiene alla commessa.'); const before = reads(); await pass(60000); expect(reads()).toBe(before);
  });
  it('la risposta che non contiene la verifica inviata non è una conferma', async () => {
    await openPiece(1); plant.respond('PUT', 'inspections', () => jsonResponse(plant.piece(plant.order(PFD005), 1), 201)); pick('Accettato'); click(/^Registra/); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Esito incerto'); expect(button('Ripeti')).toBeEnabled();
  });
  it('dopo un esito incerto la lettura periodica successiva riconosce il comando arrivato in ritardo', async () => {
    await openPiece(1); plant.lostBefore('PUT', 'inspections'); pick('Accettato'); click(/^Registra/); await pass(); expect(button('Ripeti')).toBeEnabled(); accept(1); await pass(5000);
    expect(screen.getByRole('status')).toHaveTextContent('Risulta registrato'); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument(); expect(plant.count('PUT')).toBe(1);
  });
  it('sessione in scadenza: dati e modulo restano, l’avviso lo spiega e il rientro torna qui', async () => {
    const value = fakeSession({ roles: ['quality'], expiresAt: Date.now() / 1000 + 30, renewal: 'last' }); openApp(piecePath(PFD005, P(1)), plant, value); await pass(); pick('Respinto'); await pass(20000);
    expect(screen.getByRole('alert')).toHaveTextContent('Se stavi compilando un modulo, copia il testo: dopo l’accesso va ricompilato.'); const before = reads(); await pass(120000); expect(reads()).toBe(before); expect(screen.getByRole('radio', { name: 'Respinto' })).toBeChecked(); expect(value.expire).not.toHaveBeenCalled();
    click('Accedi di nuovo'); expect(value.login).toHaveBeenCalledWith(piecePath(PFD005, P(1)));
  });
});
describe('collegamenti diretti', () => {
  it.each([['/qualita/commesse/non-uuid'], [`/qualita/commesse/${PF026}/pezzi/pf-026-p001`], [`/qualita/commesse/non-uuid/pezzi/PF-026-P001`]])('%s: ID non valido senza login né chiamate', async path => {
    const { value } = openApp(path, plant, fakeSession({ status: 'anonymous' })); await pass(); expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled(); expect(plant.calls).toHaveLength(0);
  });
  it.each(['/qualita', lotPath(PF026), piecePath(PF026, 'PF-026-P020')])('%s chiede l’accesso e torna allo stesso percorso', async path => {
    vi.useRealTimers(); const { value } = openApp(path, plant, fakeSession({ status: 'anonymous' })); await waitFor(() => expect(value.login).toHaveBeenCalledWith(path)); expect(plant.calls).toHaveLength(0);
  });
});
