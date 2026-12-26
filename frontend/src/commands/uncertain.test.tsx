import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PF026, PFD005, Plant } from '../test/plant';
import { openApp, pass } from '../test/app';
import { jsonResponse } from '../test/productionFixtures';
import { machinePath, outcomesPath, piecePath, planPath } from '../routing';
// Sette comandi per tre situazioni, più la rilettura fallita: un solo meccanismo, le stesse attese ovunque.
// Il confronto fra i due invii comprende corpo, percorso e, dove c'è, If-Match.
let plant: Plant; const piece = 'PF-DEMO-005-P001'; const A = { machineId: 'MC-SAW-01', operatorId: 'OP-01' }; const B = { machineId: 'MC-SAW-02', operatorId: 'OP-02' };
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name })); const radio = (name: RegExp) => fireEvent.click(screen.getByRole('radio', { name }));
const reject = () => plant.outcomeReceived(PFD005, piece, 1, 'REJECTED', 'OTHER');
interface Case { name: string; path: string; method: string; fragment: string; read: string; prepare: () => void; act: () => void; other: () => void }
const cases: Case[] = [
  { name: 'assegnazione', path: planPath(PF026), method: 'PUT', fragment: '/assignment', read: '/work-plan', prepare: () => undefined, act: () => { radio(/^MC-SAW-01 /); radio(/^OP-01 /); click('Assegna CUT'); }, other: () => plant.assign(PF026, 1, B) },
  { name: 'completamento', path: planPath(PF026), method: 'POST', fragment: '/completion', read: '/work-plan', prepare: () => plant.assign(PF026, 1, A), act: () => { click('Completa CUT'); click('Conferma completamento'); }, other: () => plant.assign(PF026, 1, B) },
  { name: 'verifica', path: piecePath(PFD005, piece), method: 'PUT', fragment: '/inspections/', read: `/pieces/${piece}`, prepare: () => plant.openLot(PFD005), act: () => { radio(/^Accettato$/); click(/^Registra/); }, other: () => plant.inspect(PFD005, piece, 1, { outcome: 'REJECTED', defectCode: 'OTHER' }) },
  { name: 'decisione di rilavorare', path: outcomesPath(PFD005), method: 'PUT', fragment: '/reworks/', read: '/quality', prepare: reject, act: () => click(/^Decidi/), other: () => plant.outcomeReceived(PFD005, piece, 2, 'ACCEPTED') },
  { name: 'completamento della rilavorazione', path: outcomesPath(PFD005), method: 'POST', fragment: '/completion', read: '/quality', prepare: () => { reject(); plant.decide(PFD005, piece, 1); }, act: () => { click(/^Completa/); click('Conferma completamento'); },
    other: () => { plant.order(PFD005).outcomes.get(1)!.reworks = []; } },
  { name: 'fermo', path: machinePath('MC-SAW-01'), method: 'PUT', fragment: '/stoppages/1', read: '/stoppages', prepare: () => undefined,
    act: () => { fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'BREAKDOWN' } }); fireEvent.change(screen.getByLabelText('Descrizione'), { target: { value: 'Lama rotta' } }); click('Registra il fermo 1'); click('Conferma fermo'); },
    other: () => plant.stop('MC-SAW-01', { reason: 'OTHER', description: 'Altro testo' }) },
  { name: 'ripristino', path: machinePath('MC-SAW-01'), method: 'PUT', fragment: '/restoration', read: '/stoppages', prepare: () => plant.stop('MC-SAW-01'),
    act: () => { fireEvent.change(screen.getByLabelText('Lavoro svolto'), { target: { value: 'Lama nuova' } }); click('Registra il ripristino del fermo 1'); click('Conferma ripristino'); }, other: () => plant.restore('MC-SAW-01', { workPerformed: 'Altro lavoro' }) },
];
const start = async (test: Case) => { test.prepare(); openApp(test.path, plant); await pass(); }; const sent = (test: Case) => plant.calls.filter(call => call.method === test.method && call.path.includes(test.fragment));
beforeEach(() => {
  vi.useFakeTimers(); plant = new Plant();
  // AbortSignal.timeout usa l'orologio reale: qui segue i tempi simulati, con lo stesso motivo di annullamento.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => { const controller = new AbortController(); setTimeout(() => controller.abort(new DOMException('scaduta', 'TimeoutError')), ms); return controller.signal; });
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe.each(cases)('esito incerto: $name', test => {
  it('risposta persa dopo la registrazione: risulta registrato, senza un secondo invio', async () => {
    await start(test); plant.lostAfter(test.method, test.fragment); test.act(); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Risulta registrato'); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument(); expect(sent(test)).toHaveLength(1);
  });
  it('comando mai arrivato: Ripeti invia gli stessi dati, solo su richiesta', async () => {
    await start(test); plant.lostBefore(test.method, test.fragment); test.act(); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Esito incerto'); await pass(30000); expect(sent(test)).toHaveLength(1);
    click('Ripeti'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); const [first, second] = sent(test); expect(second).toEqual(first); expect(sent(test)).toHaveLength(2);
  });
  it('situazione già cambiata: Ripeti non c’è', async () => {
    await start(test); plant.once(test.method, test.fragment, () => { test.other(); throw new TypeError('rete'); }); test.act(); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('La situazione è cambiata'); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument(); expect(sent(test)).toHaveLength(1);
  });
  it('rilettura fallita: solo Aggiorna, che poi chiarisce', async () => {
    await start(test); plant.lostAfter(test.method, test.fragment); plant.lostBefore('GET', test.read); test.act(); await pass(); expect(screen.getByText(/Usa Aggiorna/)).toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument();
    click('Aggiorna'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Risulta registrato'); expect(sent(test)).toHaveLength(1);
  });
  it.each([['500', () => jsonResponse({}, 500)], ['502 del proxy', () => new Response('', { status: 502, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } })], ['risposta non valida', () => jsonResponse({})]])('%s: incerto, non un rifiuto', async (_name, response) => {
    await start(test); plant.respond(test.method, test.fragment, response); test.act(); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Esito incerto'); expect(screen.getByRole('button', { name: 'Ripeti' })).toBeEnabled();
  });
  it('timeout: incerto dopo 15 secondi', async () => {
    await start(test); plant.silent(test.method, test.fragment); test.act(); await pass(14900); expect(screen.queryByText(/Esito incerto/)).not.toBeInTheDocument(); await pass(200); expect(screen.getByRole('alert')).toHaveTextContent('Esito incerto');
  });
});
