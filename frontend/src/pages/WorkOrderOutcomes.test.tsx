import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PFD005, Plant, reworkData } from '../test/plant';
import { openApp, pass } from '../test/app';
import { fakeSession } from '../test/session';
import { jsonResponse } from '../test/productionFixtures';
import { outcomesPath } from '../routing';
let plant: Plant; const P = (n: number) => `PF-DEMO-005-P00${n}`; const button = (name: string | RegExp) => screen.getByRole('button', { name }); const click = (name: string | RegExp) => fireEvent.click(button(name));
const outcome = (n: number, inspection: number, value: 'ACCEPTED' | 'REJECTED') => plant.outcomeReceived(PFD005, P(n), inspection, value, value === 'REJECTED' ? 'SURFACE_DEFECT' : undefined);
const open = async () => { const page = openApp(outcomesPath(PFD005), plant); await pass(); return page; };
const reads = () => plant.count('GET', '/quality'); const count = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;
const titles = (level: number) => screen.getAllByRole('heading', { level }).map(item => item.textContent); const piece = (n: number) => screen.getByRole('heading', { level: 4, name: P(n) }).closest('li')!;
const complete = async (n: number) => { click(`Completa la rilavorazione di ${P(n)}`); click('Conferma completamento'); await pass(); };
beforeEach(() => { vi.useFakeTimers(); plant = new Plant(); }); afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('esiti e rilavorazione', () => {
  it('senza esiti spiega il ritardo; l’esito compare da solo, con i respinti per primi', async () => {
    await open(); expect(screen.getByText('Nessun esito ricevuto da Qualità.')).toBeInTheDocument(); expect(screen.getByText(/passano da un servizio all’altro in qualche secondo/)).toBeInTheDocument(); expect(count('In attesa di esito')).toHaveTextContent('5');
    outcome(1, 1, 'ACCEPTED'); outcome(3, 1, 'REJECTED'); await pass(5000); expect(titles(3)).toEqual(['Respinti, da decidere 1', 'Accettati 1']); expect(titles(4)).toEqual([P(3), P(1)]);
    expect(count('Accettati')).toHaveTextContent('1'); expect(count('Respinti')).toHaveTextContent('1'); expect(screen.getByText('SURFACE_DEFECT')).toBeInTheDocument(); expect(plant.commands()).toHaveLength(0);
  });
  it('decisione e completamento, due respingimenti dello stesso pezzo, sempre con lo stesso ID', async () => {
    outcome(1, 1, 'REJECTED'); await open(); click(`Decidi la rilavorazione di ${P(1)}`); await pass(); expect(screen.getByRole('status')).toHaveTextContent(`Rilavorazione di ${P(1)} decisa per la verifica 1.`); expect(count('In rilavorazione')).toHaveTextContent('1');
    await complete(1); expect(screen.getByRole('status')).toHaveTextContent('Fra qualche secondo il pezzo torna da riverificare in Qualità'); expect(count('Da riverificare')).toHaveTextContent('1');
    outcome(1, 2, 'REJECTED'); await pass(5000); click(`Decidi la rilavorazione di ${P(1)}`); await pass(); await complete(1); outcome(1, 3, 'ACCEPTED'); await pass(5000);
    expect(titles(4)).toEqual([P(1)]); expect(within(screen.getByRole('list', { name: `Rilavorazioni di ${P(1)}` })).getAllByRole('listitem')).toHaveLength(2); expect(count('Pezzi')).toHaveTextContent('5');
    expect(plant.commands().map(call => `${call.method} ${call.path.split('/').slice(6).join('/')}`)).toEqual([`PUT ${P(1)}/reworks/1`, `POST ${P(1)}/reworks/1/completion`, `PUT ${P(1)}/reworks/2`, `POST ${P(1)}/reworks/2/completion`]);
    expect(plant.commands().every(call => JSON.stringify(call.body) === '{}')).toBe(true);
  });
  it('200 su una decisione già presa si distingue dal 201', async () => {
    outcome(1, 1, 'REJECTED'); await open(); plant.decide(PFD005, P(1), 1); click(/^Decidi/); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Già registrato'); expect(plant.outcome(plant.order(PFD005), 1).reworks).toHaveLength(1);
  });
  it('solo il completamento chiede conferma; annullarla non invia nulla', async () => {
    outcome(1, 1, 'REJECTED'); plant.decide(PFD005, P(1), 1); await open(); const opener = button(/^Completa/); opener.focus(); fireEvent.click(opener); const dialog = screen.getByRole('dialog', { name: `Confermi la fine della rilavorazione di ${P(1)}?` });
    expect(dialog).toHaveTextContent('verifica 1'); fireEvent.click(within(dialog).getByRole('button', { name: 'Annulla' })); expect(opener).toHaveFocus(); await pass(); expect(plant.commands()).toHaveLength(0);
  });
  it('se un altro completa mentre la conferma è aperta, la conferma sparisce', async () => {
    outcome(1, 1, 'REJECTED'); plant.decide(PFD005, P(1), 1); await open(); click(/^Completa/); plant.completeRework(PFD005, P(1), 1); await pass(5000); expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); expect(plant.commands()).toHaveLength(0);
  });
  it('doppio clic: una sola decisione e un solo completamento', async () => {
    outcome(1, 1, 'REJECTED'); await open(); const decide = button(/^Decidi/); act(() => { decide.click(); decide.click(); }); await pass(); click(/^Completa/); const confirm = button('Conferma completamento'); act(() => { confirm.click(); confirm.click(); }); await pass();
    expect(plant.count('PUT')).toBe(1); expect(plant.count('POST')).toBe(1);
  });
  it.each([['OUTCOME_NOT_AVAILABLE', 'non è ancora arrivato in Produzione'], ['PIECE_NOT_REJECTED', 'non c’è nulla da rilavorare']])('spiega il 409 %s, rilegge e non ripete', async (code, message) => {
    outcome(1, 1, 'REJECTED'); await open(); plant.problem('PUT', 'reworks', code, reworkData); const before = reads(); click(/^Decidi/); await pass(); expect(screen.getByRole('alert')).toHaveTextContent(message); expect(reads()).toBe(before + 1); await pass(15000); expect(plant.count('PUT')).toBe(1);
  });
  it('spiega REWORK_NOT_REQUESTED sul completamento', async () => {
    outcome(1, 1, 'REJECTED'); plant.decide(PFD005, P(1), 1); await open(); plant.problem('POST', 'completion', 'REWORK_NOT_REQUESTED', reworkData); await complete(1); expect(screen.getByRole('alert')).toHaveTextContent('non è stata decisa una rilavorazione');
  });
  it('«Commessa chiudibile» compare solo da closable e ferma la lettura; conta i pezzi, non le verifiche', async () => {
    outcome(1, 1, 'REJECTED'); plant.decide(PFD005, P(1), 1); plant.completeRework(PFD005, P(1), 1); outcome(1, 2, 'ACCEPTED'); for (const n of [2, 3, 4]) outcome(n, 1, 'ACCEPTED'); await open(); expect(screen.queryByText('Commessa chiudibile')).not.toBeInTheDocument();
    outcome(5, 1, 'ACCEPTED'); await pass(5000); expect(screen.getByRole('heading', { name: 'Commessa chiudibile' })).toBeInTheDocument(); expect(count('Accettati')).toHaveTextContent('5'); const before = reads(); await pass(120000); expect(reads()).toBe(before);
    expect(screen.queryByRole('button', { name: /chiudi/i })).not.toBeInTheDocument();
  });
  it('i gruppi seguono l’urgenza; gli accettati partono richiusi e restano aperti dopo una rilettura', async () => {
    outcome(1, 1, 'ACCEPTED'); for (const n of [2, 3, 4]) outcome(n, 1, 'REJECTED'); plant.decide(PFD005, P(2), 1); plant.completeRework(PFD005, P(2), 1); plant.decide(PFD005, P(4), 1); await open();
    expect(titles(3)).toEqual(['Respinti, da decidere 1', 'In rilavorazione 1', 'Rilavorati, in attesa della nuova verifica 1', 'Accettati 1']); expect(titles(4)).toEqual([P(3), P(4), P(2), P(1)]);
    const group = piece(1).closest('details')!; expect(group.open).toBe(false); group.open = true; outcome(5, 1, 'ACCEPTED'); await pass(5000); expect(piece(5).closest('details')).toBe(group); expect(group.open).toBe(true);
  });
  it('il difetto è in italiano con il codice; un codice sconosciuto resta com’è', async () => {
    outcome(1, 1, 'REJECTED'); plant.outcomeReceived(PFD005, P(2), 1, 'REJECTED', 'NEW_DEFECT'); await open();
    expect(piece(1)).toHaveTextContent('Difetto: Difetto superficiale SURFACE_DEFECT'); expect(piece(2)).toHaveTextContent('Difetto: NEW_DEFECT');
  });
  it('conferma ed esito stanno nel pezzo interessato e lo seguono quando cambia gruppo', async () => {
    for (const n of [1, 2]) outcome(n, 1, 'REJECTED'); await open(); click(`Decidi la rilavorazione di ${P(2)}`); await pass(); const box = screen.getByRole('status'); expect(piece(2)).toContainElement(box);
    click(`Completa la rilavorazione di ${P(2)}`); expect(piece(2)).toContainElement(screen.getByRole('dialog')); click('Conferma completamento'); await pass(); const done = screen.getByRole('status'); expect(piece(2)).toContainElement(done); done.focus();
    outcome(2, 2, 'REJECTED'); await pass(5000); expect(screen.getByRole('status')).toBe(done); expect(piece(2)).toContainElement(done); expect(done).toHaveFocus();
    // Fra gli accettati, richiusi, non si vedrebbe: resta sopra gli elenchi, sempre lo stesso elemento.
    outcome(2, 3, 'ACCEPTED'); await pass(5000); expect(screen.getByRole('status')).toBe(done); expect(piece(2)).not.toContainElement(done); expect(done.closest('details')).toBeNull(); expect(done).toHaveFocus();
  });
  it('ogni gruppo ha le proprie pagine da 20 e i conteggi usano la notazione italiana', async () => {
    const big = '00000000-0000-4000-8000-00000000aaaa'; const id = (n: number) => `PF-GRANDE-P${String(n).padStart(5, '0')}`; plant.add(big, 'PF-GRANDE', 12500, ['CUT']);
    for (let n = 1; n <= 45; n++) plant.outcomeReceived(big, id(n), 1, n <= 21 ? 'REJECTED' : 'ACCEPTED', n <= 21 ? 'SURFACE_DEFECT' : undefined);
    openApp(outcomesPath(big), plant); await pass(); expect(count('Pezzi')).toHaveTextContent('12.500'); expect(count('In attesa di esito')).toHaveTextContent('12.455'); expect(titles(4)).toHaveLength(40);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Pagine: Respinti, da decidere' })).getByRole('button', { name: 'Successiva' })); expect(titles(4)).toHaveLength(21); expect(titles(4)[0]).toBe(id(21));
  });
  it('le pagine dei gruppi mostrano ogni pezzo una volta sola, nell’ordine di prima, senza chiamate né conteggi diversi', async () => {
    const big = '00000000-0000-4000-8000-00000000aaaa'; const id = (n: number) => `PF-GRANDE-P${String(n).padStart(3, '0')}`; plant.add(big, 'PF-GRANDE', 200, ['CUT']);
    // Stati alternati: 41 pezzi per gruppo, quindi tre pagine con l'ultima di un solo pezzo.
    for (let n = 1; n <= 164; n++) {
      plant.outcomeReceived(big, id(n), 1, n % 4 ? 'REJECTED' : 'ACCEPTED', n % 4 ? 'SURFACE_DEFECT' : undefined);
      if (n % 4 > 1) plant.decide(big, id(n), 1); if (n % 4 === 3) plant.completeRework(big, id(n), 1);
    }
    openApp(outcomesPath(big), plant); await pass(); const groups = ['Respinti, da decidere', 'In rilavorazione', 'Rilavorati, in attesa della nuova verifica', 'Accettati']; const all = Array.from({ length: 164 }, (_, i) => i + 1);
    const shown = (label: string) => within(screen.getByRole('list', { name: label })).getAllByRole('heading', { level: 4 }).map(item => item.textContent);
    const next = (label: string) => within(screen.getByRole('navigation', { name: `Pagine: ${label}` })).getByRole<HTMLButtonElement>('button', { name: 'Successiva' });
    const counts = () => ['Pezzi', 'In attesa di esito', 'Accettati', 'Respinti', 'In rilavorazione', 'Da riverificare'].map(label => count(label)?.textContent); const before = [counts(), plant.calls.length];
    const walked = groups.flatMap(label => { const pages = [shown(label)]; while (!next(label).disabled) { fireEvent.click(next(label)); pages.push(shown(label)); } expect(pages.map(page => page.length)).toEqual([20, 20, 1]); return pages.flat(); });
    expect(walked).toEqual([1, 2, 3, 0].flatMap(rest => all.filter(n => n % 4 === rest)).map(id)); expect(new Set(walked).size).toBe(164);
    expect(before[0]).toEqual(['200', '36', '41', '41', '41', '41']); expect([counts(), plant.calls.length]).toEqual(before);
    // L'ultimo pezzo della terza pagina cambia gruppo: la pagina torna alla seconda e il pezzo compare una volta sola, nell'altro.
    plant.decide(big, id(161), 1); await pass(5000); expect(shown(groups[0])).toEqual(all.filter(n => n % 4 === 1).slice(20, 40).map(id)); expect(shown(groups[1])).toEqual([id(161), id(162)]); expect(titles(4).filter(title => title === id(161))).toHaveLength(1);
    expect(counts()).toEqual(['200', '36', '41', '40', '42', '41']); expect(plant.commands()).toHaveLength(0);
  });
  describe('conferma aperta, pagine e riletture', () => {
    const big = '00000000-0000-4000-8000-00000000aaaa'; const id = (n: number) => `PF-GRANDE-P${String(n).padStart(3, '0')}`; const rework = (n: number) => { plant.outcomeReceived(big, id(n), 1, 'REJECTED', 'SURFACE_DEFECT'); plant.decide(big, id(n), 1); };
    const turn = (name: string) => fireEvent.click(within(screen.getByRole('navigation', { name: 'Pagine: In rilavorazione' })).getByRole('button', { name })); const dialog = () => screen.queryByRole('dialog');
    // Venti pezzi in rilavorazione, dal 2 al 21: il 21 è l'ultimo della prima pagina e l'arrivo dell'1 lo sposta sulla seconda.
    beforeEach(async () => { plant.add(big, 'PF-GRANDE', 200, ['CUT']); for (let n = 2; n <= 21; n++) rework(n); openApp(outcomesPath(big), plant); await pass(); });
    const pushed = async () => { click(`Completa la rilavorazione di ${id(21)}`); await pass(); expect(button('Annulla')).toHaveFocus(); const opened = dialog(); rework(1); await pass(5000); expect(titles(4)).not.toContain(id(21)); return opened; };
    it('resta aperta, con il focus, se una rilettura sposta il pezzo sulla pagina successiva; cambiare pagina non la riapre', async () => {
      const opened = await pushed(); expect(dialog()).toBe(opened); expect(opened).toBeInTheDocument(); expect(button('Annulla')).toHaveFocus();
      const next = within(screen.getByRole('navigation', { name: 'Pagine: In rilavorazione' })).getByRole('button', { name: 'Successiva' }); next.focus(); turn('Successiva'); await pass(); expect(titles(4)).toEqual([id(21)]); expect(dialog()).toBe(opened); expect(button('Annulla')).not.toHaveFocus(); expect(plant.commands()).toHaveLength(0);
      click('Conferma completamento'); await pass(); expect(plant.commands().map(call => call.path.split('/').slice(6).join('/'))).toEqual([`${id(21)}/reworks/1/completion`]); expect(dialog()).toBeNull();
    });
    it('annullata fuori pagina non lascia il focus perso e non si riapre', async () => {
      await pushed(); fireEvent.keyDown(button('Annulla'), { key: 'Escape' }); await pass(); expect(dialog()).toBeNull(); expect(document.body).not.toHaveFocus(); turn('Successiva'); await pass(); expect(titles(4)).toEqual([id(21)]); expect(dialog()).toBeNull(); expect(plant.commands()).toHaveLength(0);
    });
    it('annullata dopo un cambio di pagina riporta il focus al pulsante del pezzo', async () => {
      await pushed(); turn('Successiva'); await pass(); click('Annulla'); expect(button(`Completa la rilavorazione di ${id(21)}`)).toHaveFocus();
    });
    it('non più valida si chiude spiegandolo, recupera il focus e non torna nemmeno se una lettura ripropone lo stato di prima', async () => {
      const before = jsonResponse(plant.outcomes(plant.order(big))); click(`Completa la rilavorazione di ${id(21)}`); await pass(); plant.completeRework(big, id(21), 1); await pass(5000); expect(dialog()).toBeNull();
      expect(screen.getByRole('status')).toHaveTextContent(`Conferma chiusa`); expect(screen.getByRole('status')).toHaveFocus(); expect(screen.getByRole('heading', { level: 4, name: id(21) }).closest('li')).toContainElement(screen.getByRole('status'));
      plant.respond('GET', '/quality', () => before); await pass(5000); expect(button(`Completa la rilavorazione di ${id(21)}`)).toBeInTheDocument(); expect(dialog()).toBeNull(); expect(plant.commands()).toHaveLength(0);
    });
    it('segue il pezzo anche verso la pagina precedente, restando fuori dall’elenco ma nel suo gruppo', async () => {
      rework(22); rework(23); await pass(5000); turn('Successiva'); expect(titles(4)).toEqual([id(22), id(23)]); click(`Completa la rilavorazione di ${id(22)}`); await pass(); const opened = dialog()!; plant.completeRework(big, id(2), 1); await pass(5000);
      const list = screen.getByRole('list', { name: 'In rilavorazione' }); expect(within(list).getAllByRole('heading', { level: 4 }).map(item => item.textContent)).toEqual([id(23)]); expect(dialog()).toBe(opened); expect(button('Annulla')).toHaveFocus(); expect(list).not.toContainElement(opened);
      expect(opened.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); expect(list.parentElement).toContainElement(opened); turn('Precedente'); expect(screen.getByRole('heading', { level: 4, name: id(22) }).closest('li')).toContainElement(opened);
    });
    it('la chiusura non toglie il focus a chi è altrove; l’avviso sparisce alla conferma successiva', async () => {
      click(`Completa la rilavorazione di ${id(21)}`); await pass(); const refresh = button('Aggiorna'); refresh.focus(); plant.completeRework(big, id(21), 1); await pass(5000); expect(screen.getByRole('status')).toHaveTextContent('Conferma chiusa'); expect(refresh).toHaveFocus();
      click(`Completa la rilavorazione di ${id(3)}`); await pass(); expect(screen.queryByText('Conferma chiusa')).toBeNull(); expect(dialog()).toBeInTheDocument(); expect(plant.commands()).toHaveLength(0);
    });
    it('aprirla per un altro pezzo la sostituisce e riparte da Annulla', async () => {
      click(`Completa la rilavorazione di ${id(2)}`); await pass(); button('Conferma completamento').focus(); click(`Completa la rilavorazione di ${id(3)}`); await pass(); expect(screen.getAllByRole('dialog')).toHaveLength(1); expect(dialog()).toHaveAccessibleName(`Confermi la fine della rilavorazione di ${id(3)}?`); expect(button('Annulla')).toHaveFocus();
    });
  });
  it('un closable incoerente non viene creduto', async () => {
    const wrong = reworkData.semanticCounterexamples.find(item => item.id === 'closable-with-rejection')!.value as { workOrderId: string }; for (let i = 0; i < 2; i++) plant.respond('GET', '/quality', () => jsonResponse(wrong));
    openApp(outcomesPath(wrong.workOrderId), plant); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('risposta inattesa'); expect(screen.queryByText('Commessa chiudibile')).not.toBeInTheDocument();
  });
  it('commessa inesistente: lettura ferma; ID malformato: nessun login né chiamata', async () => {
    const page = openApp(outcomesPath('00000000-0000-4000-8000-000000000999'), plant); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Commessa non trovata.'); const before = plant.calls.length; await pass(60000); expect(plant.calls).toHaveLength(before); page.unmount();
    const { value } = openApp('/commesse/x/esiti', plant, fakeSession({ status: 'anonymous' })); await pass(); expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled(); expect(plant.calls).toHaveLength(before);
  });
});
