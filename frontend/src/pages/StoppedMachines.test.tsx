import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { follow } from '../machineStoppages/returned';
import type { MachineStoppage } from '../machineStoppages/model';
import { planPath, stoppedMachinesPath } from '../routing';
import { openApp, pass } from '../test/app';
import { PF026, PFD005, Plant } from '../test/plant';
import { jsonResponse } from '../test/productionFixtures';
import { fakeSession } from '../test/session';
let plant: Plant;
const A = { machineId: 'MC-SAW-01', operatorId: 'OP-02' }; const mill = { machineId: 'MC-CNC-01', operatorId: 'OP-04' };
const secret = { reason: 'BREAKDOWN', description: 'Descrizione riservata' };
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name })); const follows = (name: string | RegExp) => fireEvent.click(screen.getByRole('link', { name }));
const machine = (id: string) => screen.getByRole('article', { name: `Macchina ${id}` }); const back = () => screen.queryAllByRole('heading', { name: /è tornata in servizio$/ }).map(item => item.closest('div')!);
const radio = (id: string) => screen.getByRole('radio', { name: new RegExp(`^${id} `) }); const checked = () => screen.getAllByRole<HTMLInputElement>('radio').filter(item => item.checked).map(item => item.value);
const facts = (card: HTMLElement) => within(card).getAllByRole('definition').map(item => item.textContent);
async function open() { const page = openApp(stoppedMachinesPath, plant); await pass(); return page; }
beforeEach(() => { vi.useFakeTimers(); plant = new Plant(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('macchine ferme', () => {
  it('elenco vuoto, poi il fermo compare da solo appena arriva l’evento', async () => {
    plant.delivery = false; plant.assign(PF026, 1, A); await open(); expect(screen.getByText('Nessuna macchina ferma, per quanto Produzione ha ricevuto finora.')).toBeInTheDocument();
    plant.stop(A.machineId, secret); await pass(5000); expect(screen.queryAllByRole('article')).toHaveLength(0); plant.deliver(); await pass(5000);
    const saw = machine(A.machineId); expect(saw).toHaveTextContent(/Guasto · dal .* UTC/); expect(within(saw).getByText('Da ripianificare')).toBeInTheDocument(); expect(facts(saw)).toEqual(['PF-026', '1 · CUT', 'OP-02']); expect(screen.queryByText(/Nessuna macchina ferma/)).not.toBeInTheDocument();
    expect(within(within(saw).getByRole('list')).getAllByRole('link').map(item => item.textContent)).toEqual(['Scegli MC-SAW-02', 'Scegli MC-CNC-01']); expect(document.body).not.toHaveTextContent(secret.description);
    expect(within(saw).getByRole('link', { name: 'Apri il piano di PF-026' })).toHaveAttribute('href', planPath(PF026)); expect(plant.commands()).toHaveLength(0);
  });
  it('senza alternative è in attesa, con ciò che resta impegnato e il collegamento al piano; quando una si libera compare da sola', async () => {
    plant.stop('MC-CNC-02', secret); plant.assign(PFD005, 1, mill); plant.stop(mill.machineId, secret); await open();
    expect(machine('MC-CNC-02')).toHaveTextContent('Nessuna lavorazione coinvolta.'); expect(screen.getAllByRole('article')[0]).toBe(machine('MC-CNC-02')); const waiting = machine(mill.machineId);
    expect(within(waiting).getByText('In attesa')).toBeInTheDocument(); expect(facts(waiting)).toEqual(['PF-DEMO-005', '1 · MILL', 'OP-04']); expect(waiting).toHaveTextContent('Macchina, operatore e riserva materiali restano impegnati finché la macchina torna in servizio o un’altra si libera.');
    expect(waiting).not.toHaveTextContent('Da ripianificare'); expect(within(waiting).getAllByRole('link')).toHaveLength(1); plant.restore('MC-CNC-02'); await pass(5000);
    expect(waiting).toHaveTextContent('Da ripianificare'); expect(within(waiting).getByRole('link', { name: 'Scegli MC-CNC-02' })).toBeInTheDocument();
  });
  it('conta le macchine ferme, dal fermo meno recente; senza fermi non mostra un conteggio', async () => {
    plant.stop('MC-SAW-02'); await open(); expect(screen.getByText('1 macchina ferma')).toBeInTheDocument(); expect(screen.queryByText(/dal fermo meno recente/)).not.toBeInTheDocument(); plant.stop('MC-CNC-02'); await pass(5000);
    expect(screen.getByText('2 macchine ferme').closest('p')).toHaveTextContent('2 macchine ferme, dal fermo meno recente'); expect(screen.getAllByRole('article').map(item => item.getAttribute('aria-label'))).toEqual(['Macchina MC-SAW-02', 'Macchina MC-CNC-02']);
    plant.restore('MC-SAW-02'); plant.restore('MC-CNC-02'); await pass(5000); expect(screen.getByText(/^Nessuna macchina ferma/)).toBeInTheDocument(); expect(screen.queryByText(/^\d+ macchin/)).not.toBeInTheDocument();
  });
  it('quando un’alternativa si libera, il collegamento al piano conserva il focus', async () => {
    plant.stop('MC-CNC-02'); plant.assign(PFD005, 1, mill); plant.stop(mill.machineId); await open(); const plan = screen.getByRole('link', { name: 'Apri il piano di PF-DEMO-005' }); plan.focus();
    plant.restore('MC-CNC-02'); await pass(5000); expect(screen.getByRole('link', { name: 'Scegli MC-CNC-02' })).toBeInTheDocument(); expect(plan).toHaveFocus(); expect(plant.commands()).toHaveLength(0);
  });
  it('una risposta con la descrizione non rispetta il contratto e non si mostra', async () => {
    plant.stop('MC-CNC-02'); const { machineStoppages } = plant.machineStoppages(); for (let i = 0; i < 2; i++) plant.respond('GET', 'machine-stoppages', () => jsonResponse({ machineStoppages: [{ ...machineStoppages[0], description: secret.description }] }));
    await open(); expect(screen.getByRole('alert')).toHaveTextContent('Produzione ha restituito una risposta inattesa'); expect(document.body).not.toHaveTextContent(secret.description);
  });
});
describe('ritorno in servizio', () => {
  it('nomina la lavorazione ancora coinvolta, senza cambiare versione né inviare comandi, e resta finché si chiude', async () => {
    plant.assign(PF026, 1, A); plant.stop(A.machineId); await open(); expect(back()).toHaveLength(0); plant.restore(A.machineId); await pass(5000); const [notice] = back();
    expect(notice).toHaveTextContent('MC-SAW-01 è tornata in servizio'); expect(notice).toHaveTextContent('All’ultima lettura era coinvolta CUT (lavorazione 1) di PF-026. Se nessuno l’ha cambiata, la sua assegnazione torna valida. Nulla riparte da solo.');
    expect(within(notice).getByRole('link')).toHaveAttribute('href', planPath(PF026)); expect(notice).toHaveAttribute('role', 'status'); const html = notice.innerHTML; await pass(60000); expect(back()).toEqual([notice]); expect(notice.innerHTML).toBe(html);
    expect(plant.order(PF026).operations[0]).toMatchObject({ status: 'ASSIGNED', version: 1 }); expect(plant.commands()).toHaveLength(0); click('Chiudi l’avviso di MC-SAW-01'); expect(back()).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus(); await pass(10000); expect(back()).toHaveLength(0);
  });
  it('senza lavorazione all’ultima lettura non ne nomina una', async () => {
    plant.assign(PF026, 1, A); plant.stop(A.machineId); await open(); plant.assign(PF026, 1, { machineId: 'MC-SAW-02', operatorId: 'OP-02' }); await pass(5000); plant.restore(A.machineId); await pass(5000);
    expect(back()[0]).toHaveTextContent('nessuna lavorazione era coinvolta'); expect(back()[0]).not.toHaveTextContent('CUT');
  });
  it('né alla prima lettura né dopo un errore; dopo l’errore vale il confronto con l’ultima riuscita', async () => {
    plant.stop(A.machineId); await open(); expect(back()).toHaveLength(0); plant.respond('GET', 'machine-stoppages', () => jsonResponse({}, 500)); await pass(5000);
    expect(screen.getByRole('alert')).toHaveTextContent('Lettura non riuscita'); expect(back()).toHaveLength(0); expect(machine(A.machineId)).toBeInTheDocument(); await pass(10000); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); expect(back()).toHaveLength(0);
    plant.respond('GET', 'machine-stoppages', () => jsonResponse({}, 500)); plant.restore(A.machineId); await pass(5000); expect(back()).toHaveLength(0); await pass(10000); expect(back()).toHaveLength(1);
  });
  it('primo caricamento fallito e poi elenco vuoto: nessun avviso', async () => {
    for (let i = 0; i < 2; i++) plant.respond('GET', 'machine-stoppages', () => jsonResponse({}, 500)); await open(); await pass(10000); expect(screen.getByText(/Nessuna macchina ferma/)).toBeInTheDocument(); expect(back()).toHaveLength(0);
  });
  it('ripristino e nuovo fermo fra due letture: la voce si aggiorna, nessun avviso', async () => {
    plant.stop(A.machineId, secret); await open(); const before = machine(A.machineId).textContent; plant.restore(A.machineId); plant.stop(A.machineId, { reason: 'OTHER', description: 'x' }); await pass(5000);
    expect(machine(A.machineId)).toHaveTextContent('Altro · dal'); expect(machine(A.machineId).textContent).not.toBe(before); expect(back()).toHaveLength(0);
  });
  it('solo stoppedAt diverso non è un ritorno', () => {
    const item: MachineStoppage = { machineId: 'M1', machineName: 'Uno', reason: 'OTHER', stoppedAt: '2026-12-28T07:00:00Z', affectedOperation: null }; const later = { ...item, stoppedAt: '2026-12-28T08:00:00Z' };
    expect(follow({ items: [item], returned: [] }, [later])).toEqual({ items: [later], returned: [] }); expect(follow({ returned: [] }, [])).toEqual({ items: [], returned: [] });
  });
  it('un nuovo fermo della stessa macchina toglie l’avviso', async () => {
    plant.stop(A.machineId); await open(); plant.restore(A.machineId); await pass(5000); expect(back()).toHaveLength(1); plant.stop(A.machineId); await pass(5000); expect(back()).toHaveLength(0); expect(machine(A.machineId)).toBeInTheDocument();
  });
});
describe('dal fermo al piano', () => {
  const stopped = async () => { plant.assign(PF026, 1, A); plant.stop(A.machineId); await open(); };
  const notice = () => screen.queryByText(/Nulla è stato inviato/); const changed = () => screen.queryByRole('heading', { name: 'Nessuna scelta preselezionata' });
  it('la scelta apre il piano con macchina e operatore selezionati e non invia nulla; poi decide la persona', async () => {
    await stopped(); follows('Scegli MC-SAW-02'); await pass(); expect(checked()).toEqual(['MC-SAW-02', 'OP-02']); expect(notice()).toHaveTextContent('sono stati preselezionati MC-SAW-02 e l’operatore attuale OP-02.'); expect(screen.getByLabelText('Lavorazione')).toHaveValue('1');
    await pass(60000); expect(plant.commands()).toHaveLength(0); click('Riassegna CUT'); await pass(); expect(plant.commands()).toEqual([{ method: 'PUT', path: `/api/production/work-orders/${PF026}/work-plan/operations/1/assignment`, body: { machineId: 'MC-SAW-02', operatorId: 'OP-02' }, ifMatch: '"1"' }]);
    expect(notice()).not.toBeInTheDocument(); expect(screen.queryByText(/da ripianificare/)).not.toBeInTheDocument(); expect(plant.machineStoppages().machineStoppages[0].affectedOperation).toBeNull();
  });
  it('con la versione cambiata non preseleziona e lo dice', async () => {
    await stopped(); plant.assign(PF026, 1, { machineId: 'MC-CNC-01', operatorId: 'OP-02' }); follows('Scegli MC-SAW-02'); await pass(); expect(checked()).toEqual([]); expect(changed()!.closest('[role="alert"]')).toHaveTextContent('La lavorazione è cambiata da quando l’hai vista in Macchine ferme.'); expect(plant.commands()).toHaveLength(0);
  });
  it('con la lavorazione completata non preseleziona, neppure per quella successiva', async () => {
    await stopped(); plant.restore(A.machineId); plant.complete(PF026, 1); follows('Scegli MC-SAW-02'); await pass(); expect(changed()).toBeInTheDocument(); expect(checked()).toEqual([]);
  });
  it('vale una volta sola: né per la lavorazione successiva, né dopo Aggiorna, né riaprendo il piano', async () => {
    await stopped(); follows('Scegli MC-SAW-02'); await pass(); fireEvent.click(radio('MC-CNC-01')); click('Aggiorna'); await pass(); expect(checked()).toEqual(['MC-CNC-01', 'OP-02']); click('Riassegna CUT'); await pass(); click('Completa CUT'); click('Conferma completamento'); await pass();
    expect(screen.getByRole('button', { name: 'Assegna DRILL' })).toBeInTheDocument(); expect(checked()).toEqual([]); expect(notice()).not.toBeInTheDocument();
  });
  it('dopo un 412 le scelte preselezionate restano e la versione è quella riletta solo al nuovo gesto', async () => {
    await stopped(); follows('Scegli MC-SAW-02'); await pass(); plant.meanwhile('PUT', 'assignment', () => plant.assign(PF026, 1, { machineId: 'MC-CNC-01', operatorId: 'OP-05' })); click('Riassegna CUT'); await pass();
    expect(screen.getByRole('alert')).toHaveTextContent('questo invio non ha registrato nulla'); expect(checked()).toEqual(['MC-SAW-02', 'OP-02']); await pass(60000); expect(plant.commands().map(call => call.ifMatch)).toEqual(['"1"']); click('Riassegna CUT'); await pass(); expect(plant.commands().map(call => call.ifMatch)).toEqual(['"1"', '"2"']);
  });
  it('il collegamento semplice apre il piano senza preselezione né avvisi', async () => {
    await stopped(); follows('Apri il piano di PF-026'); await pass(); expect(checked()).toEqual([]); expect(notice()).not.toBeInTheDocument(); expect(changed()).not.toBeInTheDocument();
  });
  const valid = { sequence: 1, machineId: 'MC-SAW-02', operatorId: 'OP-02', operationVersion: 1 };
  it('dopo l’uso la scelta sparisce dalla cronologia', async () => {
    plant.assign(PF026, 1, A); openApp(planPath(PF026), plant, fakeSession({ roles: ['production'] }), { replan: valid }); await pass(); expect(checked()).toEqual(['MC-SAW-02', 'OP-02']); expect(screen.getByTestId('location-state')).toHaveTextContent('null');
  });
  it('una lavorazione già completata non si preseleziona neppure se la versione coincide', async () => {
    plant.assign(PF026, 1, A); plant.complete(PF026, 1); openApp(planPath(PF026), plant, fakeSession({ roles: ['production'] }), { replan: { ...valid, operationVersion: 2 } }); await pass(); expect(checked()).toEqual([]); expect(changed()).toBeInTheDocument();
  });
  it.each([null, 'testo', 7, [], {}, { replan: null }, { replan: [] }, { replan: { ...valid, sequence: 0 } }, { replan: { ...valid, sequence: '1' } }, { replan: { ...valid, operationVersion: 0 } }, { replan: { ...valid, operationVersion: 1.5 } },
    { replan: { ...valid, machineId: 'mc-saw-02' } }, { replan: { ...valid, operatorId: undefined } }, { replan: { ...valid, extra: 1 } }, { replan: { ...valid, machineId: 'MC-SAW-99' } }, { replan: { ...valid, sequence: 9 } }])('stato di navigazione malformato %j: ignorato', async state => {
      plant.assign(PF026, 1, A); openApp(planPath(PF026), plant, fakeSession({ roles: ['production'] }), state); await pass(); expect(checked()).toEqual([]); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); expect(notice()).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Riassegna CUT' })).toBeEnabled();
    });
  it('dopo un nuovo accesso la preselezione è persa senza errori', async () => {
    plant.assign(PF026, 1, A); openApp('/auth/callback', plant, fakeSession({ roles: ['production'], state: { returnTo: planPath(PF026) } })); await pass(); expect(screen.getByRole('heading', { name: 'Lavorazioni' })).toBeInTheDocument(); expect(checked()).toEqual([]); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
describe('segno nel piano', () => {
  const plan = async () => { openApp(planPath(PF026), plant); await pass(); };
  it('«da ripianificare» solo per la lavorazione assegnata a una macchina ferma, con avviso accanto a Completa ancora attivo', async () => {
    plant.assign(PF026, 1, A); plant.stop('MC-SAW-02'); await plan(); expect(screen.queryByText(/da ripianificare/)).not.toBeInTheDocument(); cleanup(); plant.stop(A.machineId); await plan();
    const cut = screen.getByRole('heading', { name: 'Lavorazione CUT CUT' }).closest('li')!; for (const state of ['Assegnata', 'prossima', 'da ripianificare']) expect(within(cut).getByText(state)).toBeInTheDocument(); expect(screen.getAllByText(/da ripianificare/)).toHaveLength(1); const complete = screen.getByRole('button', { name: 'Completa CUT' });
    expect(complete).toBeEnabled(); expect(complete).toHaveAccessibleDescription(/MC-SAW-01 è ferma: finché lo è, il servizio rifiuta il completamento/); expect(screen.getByRole('link', { name: 'Vedi le macchine ferme' })).toHaveAttribute('href', stoppedMachinesPath);
  });
  it('macchina già tornata ma piano non aggiornato: il completamento riesce', async () => {
    plant.assign(PF026, 1, A); plant.stop(A.machineId); await plan(); plant.restore(A.machineId); click('Completa CUT'); click('Conferma completamento'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(screen.queryByText(/da ripianificare/)).not.toBeInTheDocument();
  });
  it('una lavorazione completata su una macchina poi ferma non è da ripianificare', async () => {
    plant.assign(PF026, 1, A); plant.complete(PF026, 1); plant.stop(A.machineId); await plan(); expect(screen.queryByText(/da ripianificare/)).not.toBeInTheDocument();
  });
});
