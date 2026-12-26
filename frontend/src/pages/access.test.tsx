import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { machinePath, maintenancePath, stoppedMachinesPath } from '../routing';
import { openApp, pass, roleFor } from '../test/app';
import { maintenanceData, Plant, stoppagesData } from '../test/plant';
import { jsonResponse } from '../test/productionFixtures';
import { fakeSession } from '../test/session';
// Regole comuni alle tre pagine di TSK-13: accesso, guasti e servizio nominato. Il contenuto è provato pagina per pagina.
let plant: Plant;
const pages = [{ path: maintenancePath, title: 'Macchine', service: 'Manutenzione', other: 'Produzione', data: maintenanceData },
  { path: machinePath('MC-SAW-01'), title: 'Macchina MC-SAW-01', service: 'Manutenzione', other: 'Produzione', data: maintenanceData },
  { path: stoppedMachinesPath, title: 'Macchine ferme', service: 'Produzione', other: 'Manutenzione', data: stoppagesData }];
beforeEach(() => { vi.useFakeTimers(); plant = new Plant(); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe.each(pages)('accesso a $path', ({ path, title, service, other, data }) => {
  it('senza sessione chiede l’accesso e torna allo stesso percorso, senza chiamate', async () => {
    vi.useRealTimers(); const { value } = openApp(path, plant, fakeSession({ status: 'anonymous' })); await waitFor(() => expect(value.login).toHaveBeenCalledWith(path)); expect(plant.calls).toHaveLength(0);
  });
  it('dopo il callback riapre la pagina di partenza', async () => {
    openApp('/auth/callback', plant, fakeSession({ roles: [roleFor(path)], state: { returnTo: path } })); await pass(); expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });
  it('403: accesso negato, sessione conservata, lettura ferma', async () => {
    for (let i = 0; i < 2; i++) plant.respond('GET', '/api/', () => jsonResponse({}, 403)); const { value } = openApp(path, plant); await pass();
    expect(screen.getByRole('alert')).toHaveTextContent('Accesso negato. Il tuo account non ha il ruolo richiesto.'); const reads = plant.calls.length; await pass(120000);
    expect(plant.calls).toHaveLength(reads); expect(value.expire).not.toHaveBeenCalled(); expect(value.login).not.toHaveBeenCalled();
  });
  it('401: la sessione termina e la lettura si ferma', async () => {
    const { value } = openApp(path, plant); await pass(); plant.respond('GET', '/api/', () => jsonResponse({}, 401)); await pass(5000);
    expect(value.expire).toHaveBeenCalledOnce(); const reads = plant.calls.length; await pass(120000); expect(plant.calls).toHaveLength(reads);
  });
  it.each([['proxy', () => new Response('', { status: 502, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } }), `${service} non è raggiungibile.`],
    ['database', () => jsonResponse(data.examples.problems.DATABASE_UNAVAILABLE, 503, 'application/problem+json'), `Il database di ${service} non è disponibile.`],
    ['risposta non valida', () => jsonResponse({ inatteso: true }), `${service} ha restituito una risposta inattesa.`]])('guasto %s: nomina il servizio giusto, conserva i dati e riprende', async (_name, response, message) => {
      openApp(path, plant); await pass(); const shown = screen.getByRole('main').querySelectorAll('article, strong').length; plant.respond('GET', '/api/', response); await pass(5000);
      const alert = screen.getByRole('alert'); expect(alert).toHaveTextContent(message); expect(alert).not.toHaveTextContent(other); expect(screen.getByRole('main').querySelectorAll('article, strong')).toHaveLength(shown);
      await pass(9999); expect(screen.getByRole('alert')).toBeInTheDocument(); await pass(1); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  it('con la scheda nascosta si ferma e al ritorno legge subito', async () => {
    let hidden = false; vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden); const visibility = (value: boolean) => act(() => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); });
    openApp(path, plant); await pass(); const reads = plant.calls.length; visibility(true); await pass(60000); expect(plant.calls).toHaveLength(reads); visibility(false); await pass(); expect(plant.calls).toHaveLength(reads + 1);
  });
  it('si ferma prima della scadenza del token e conserva i dati', async () => {
    openApp(path, plant, fakeSession({ roles: [roleFor(path)], expiresAt: Date.now() / 1000 + 60, renewal: 'last' })); await pass(60000); const reads = plant.calls.length; await pass(60000); expect(plant.calls).toHaveLength(reads); expect(screen.getByRole('alert')).toHaveTextContent('Sessione scaduta');
    expect(screen.getByText(/^Ultima lettura/)).toBeInTheDocument();
  });
  it('una sola lettura ogni volta, cinque secondi dopo la fine della precedente, senza comandi', async () => {
    openApp(path, plant); await pass(); const reads = plant.calls.length; await pass(4999); expect(plant.calls).toHaveLength(reads); await pass(1); expect(plant.calls).toHaveLength(reads + 1);
    await pass(10000); expect(plant.calls).toHaveLength(reads + 3); expect(new Set(plant.calls.map(call => call.path)).size).toBe(1); expect(plant.commands()).toHaveLength(0);
  });
});
describe('ID della macchina nel collegamento', () => {
  it.each(['mc-saw-01', 'MC_SAW_01', '-MC', 'A'.repeat(33), 'MC-SAW-01%0A'])('%s: ID non valido senza login né chiamate', async id => {
    const { value } = openApp(`/manutenzione/macchine/${id}`, plant, fakeSession({ status: 'anonymous' })); await pass(); expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Torna alle macchine' })).toHaveAttribute('href', maintenancePath); expect(value.login).not.toHaveBeenCalled(); expect(plant.calls).toHaveLength(0);
  });
  it('un ID ben formato ma sconosciuto riceve il 404 del servizio e ferma la lettura', async () => {
    openApp(machinePath('MC-SAW-99'), plant); await pass(); expect(screen.getByRole('alert')).toHaveTextContent('Questa macchina non esiste. Torna all’elenco delle macchine.');
    const reads = plant.calls.length; await pass(120000); expect(plant.calls).toHaveLength(reads); expect(screen.getByRole('link', { name: 'Tutte le macchine' })).toHaveAttribute('href', maintenancePath);
  });
});
