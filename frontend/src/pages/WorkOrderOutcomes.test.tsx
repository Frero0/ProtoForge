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
const complete = async (n: number) => { click(`Completa la rilavorazione di ${P(n)}`); click('Conferma completamento'); await pass(); };
beforeEach(() => { vi.useFakeTimers(); plant = new Plant(); }); afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('esiti e rilavorazione', () => {
  it('senza esiti spiega il ritardo; l’esito compare da solo, con i respinti per primi', async () => {
    await open(); expect(screen.getByText('Nessun esito ricevuto da Qualità.')).toBeInTheDocument(); expect(screen.getByText(/passano da un servizio all’altro in qualche secondo/)).toBeInTheDocument(); expect(count('In attesa di esito')).toHaveTextContent('5');
    outcome(1, 1, 'ACCEPTED'); outcome(3, 1, 'REJECTED'); await pass(5000); expect(screen.getAllByRole('heading', { level: 3 }).map(item => item.textContent)).toEqual([`${P(3)} · Respinto, da decidere`, `${P(1)} · Accettato`]);
    expect(count('Accettati')).toHaveTextContent('1'); expect(count('Respinti')).toHaveTextContent('1'); expect(screen.getByText('SURFACE_DEFECT')).toBeInTheDocument(); expect(plant.commands()).toHaveLength(0);
  });
  it('decisione e completamento, due respingimenti dello stesso pezzo, sempre con lo stesso ID', async () => {
    outcome(1, 1, 'REJECTED'); await open(); click(`Decidi la rilavorazione di ${P(1)}`); await pass(); expect(screen.getByRole('status')).toHaveTextContent(`Rilavorazione di ${P(1)} decisa per la verifica 1.`); expect(count('In rilavorazione')).toHaveTextContent('1');
    await complete(1); expect(screen.getByRole('status')).toHaveTextContent('Fra qualche secondo il pezzo torna da riverificare in Qualità'); expect(count('Da riverificare')).toHaveTextContent('1');
    outcome(1, 2, 'REJECTED'); await pass(5000); click(`Decidi la rilavorazione di ${P(1)}`); await pass(); await complete(1); outcome(1, 3, 'ACCEPTED'); await pass(5000);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1); expect(within(screen.getByRole('list', { name: `Rilavorazioni di ${P(1)}` })).getAllByRole('listitem')).toHaveLength(2); expect(count('Pezzi')).toHaveTextContent('5');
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
  it('un closable incoerente non viene creduto', async () => {
    const wrong = reworkData.semanticCounterexamples.find(item => item.id === 'closable-with-rejection')!.value as { workOrderId: string }; for (let i = 0; i < 2; i++) plant.respond('GET', '/quality', () => jsonResponse(wrong));
    openApp(outcomesPath(wrong.workOrderId), plant); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('risposta inattesa'); expect(screen.queryByText('Commessa chiudibile')).not.toBeInTheDocument();
  });
  it('commessa inesistente: lettura ferma; ID malformato: nessun login né chiamata', async () => {
    const page = openApp(outcomesPath('00000000-0000-4000-8000-000000000999'), plant); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Commessa non trovata.'); const before = plant.calls.length; await pass(60000); expect(plant.calls).toHaveLength(before); page.unmount();
    const { value } = openApp('/commesse/x/esiti', plant, fakeSession({ status: 'anonymous' })); await pass(); expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled(); expect(plant.calls).toHaveLength(before);
  });
});
