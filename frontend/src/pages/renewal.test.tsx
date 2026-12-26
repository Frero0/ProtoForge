import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { machinePath, piecePath, planPath } from '../routing';
import { pass as advance } from '../test/app';
import { Keycloak, openSignedIn } from '../test/keycloak';
import { PF026, PFD005, Plant } from '../test/plant';
// Il rinnovo visto dalle pagine: libreria di accesso e applicazione vere, Keycloak e servizi simulati.
let plant: Plant; let keycloak: Keycloak; let hidden = false;
const now = Date.parse('2026-12-26T10:00:00Z'); const SAW = 'MC-SAW-01'; const piece = piecePath(PFD005, 'PF-DEMO-005-P001');
/** A passi di 5 secondi: React aggiorna la pagina solo fra un passo e l'altro. */
async function pass(ms = 0) { for (let left = ms; left > 5000; left -= 5000) await advance(5000); await advance(ms % 5000 || Math.min(ms, 5000)); }
const visibility = (value: boolean) => act(() => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
beforeEach(() => { vi.useFakeTimers({ now }); plant = new Plant(); hidden = false; vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('un rinnovo non si nota nella pagina', () => {
  it('oltre i 5 minuti il modulo resta, senza smontare la pagina e senza letture in più', async () => {
    keycloak = new Keycloak('maintenance'); await openSignedIn(machinePath(SAW), plant, keycloak); await pass(); const field = screen.getByLabelText('Descrizione');
    fireEvent.change(field, { target: { value: 'in corso' } }); field.focus(); const reads = plant.calls.length;
    await pass(239999); expect(keycloak.count('token')).toBe(0); await pass(1); expect(keycloak.count('token')).toBe(1); await pass(360000); expect(keycloak.count('token')).toBe(2);
    expect(screen.getByLabelText('Descrizione')).toBe(field); expect(field).toHaveValue('in corso'); expect(field).toHaveFocus(); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // Una lettura ogni 5 secondi, esattamente come senza rinnovi.
    expect(plant.calls).toHaveLength(reads + 120);
  });
  it('il piano, che non è periodico, non si rilegge', async () => {
    keycloak = new Keycloak('production'); await openSignedIn(planPath(PF026), plant, keycloak); await pass(); const reads = plant.calls.length; expect(reads).toBeGreaterThan(0);
    await pass(600000); expect(keycloak.count('token')).toBe(2); expect(plant.calls).toHaveLength(reads);
  });
  it('un comando in corso durante il rinnovo riceve la propria risposta', async () => {
    keycloak = new Keycloak('maintenance'); await openSignedIn(machinePath(SAW), plant, keycloak); await pass(235000);
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'BREAKDOWN' } }); fireEvent.change(screen.getByLabelText('Descrizione'), { target: { value: 'Rumore anomalo' } });
    const release = plant.slow('PUT', '/stoppages/'); click('Registra il fermo 1'); click('Conferma fermo'); await pass(6000); expect(keycloak.count('token')).toBe(1); expect(screen.getByRole('status')).toHaveTextContent('Invio in corso');
    release(); await pass(); expect(screen.getByRole('heading', { name: 'Registrato' })).toBeInTheDocument(); expect(plant.commands()).toHaveLength(1);
  });
  it('nessun token finisce nella memoria del browser', async () => {
    const store = vi.spyOn(Storage.prototype, 'setItem'); keycloak = new Keycloak('maintenance'); await openSignedIn(machinePath(SAW), plant, keycloak); await pass(600000); expect(keycloak.count('token')).toBe(2); expect(store).not.toHaveBeenCalled();
  });
});
describe('Keycloak non risponde', () => {
  it('le letture proseguono fino a 20 secondi dalla scadenza, poi l’avviso; se torna, il lavoro riprende', async () => {
    keycloak = new Keycloak('maintenance'); await openSignedIn(machinePath(SAW), plant, keycloak); await pass(); keycloak.up = false; await pass(279999); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const reads = plant.calls.length; await pass(1); expect(screen.getByRole('alert')).toHaveTextContent('Rinnovo della sessione in corso'); expect(screen.getByRole('alert')).toHaveTextContent('Keycloak non risponde. Gli aggiornamenti sono sospesi; nuovo tentativo automatico.');
    await pass(9000); expect(plant.calls).toHaveLength(reads); keycloak.up = true; await pass(1000); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); expect(plant.calls).toHaveLength(reads + 1); await pass(5000); expect(plant.calls).toHaveLength(reads + 2);
  });
  it.each([['pezzo', piece, 'quality', '/pieces/PF-DEMO-005-P001', '/api/quality/work-orders/'], ['piano', planPath(PFD005), 'production', 'work-plan', '/api/production/resources']])(
    '%s: due letture lente in sequenza, iniziate appena prima del margine, finiscono prima della scadenza', async (_name, path, role, first, second) => {
      plant.openLot(PFD005); keycloak = new Keycloak(role); const { seen } = await openSignedIn(path, plant, keycloak); await pass(); keycloak.up = false; await pass(279998);
      const releaseFirst = plant.slow('GET', first); click('Aggiorna'); await pass(9999); const releaseSecond = plant.slow('GET', second); releaseFirst(); await pass(); const reads = plant.calls.length; await pass(9999); releaseSecond(); await pass();
      expect(plant.calls).toHaveLength(reads); expect(screen.getByText(/^Ultima lettura/)).toHaveTextContent('Ultima lettura'); expect(screen.getAllByRole('alert')).toHaveLength(1); expect(screen.getByRole('alert')).toHaveTextContent('Rinnovo della sessione in corso');
      expect(seen.session!.status).toBe('authenticated'); await pass(4); expect(seen.session!.status).toBe('ended');
    });
});
describe('ritorno dopo la scadenza', () => {
  it('scheda nascosta: prima il rinnovo, poi una sola lettura', async () => {
    keycloak = new Keycloak('maintenance'); await openSignedIn(machinePath(SAW), plant, keycloak); await pass(); const reads = plant.calls.length; visibility(true); vi.setSystemTime(now + 900000);
    let answer!: () => void; keycloak.once('token', () => new Promise(resolve => { answer = () => resolve(keycloak.renewed()); })); visibility(false); await pass(3000);
    expect(keycloak.count('token')).toBe(1); expect(plant.calls).toHaveLength(reads); answer(); await pass(); expect(plant.calls).toHaveLength(reads + 1); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('PC sospeso con la scheda visibile: riprende da solo', async () => {
    keycloak = new Keycloak('maintenance'); await openSignedIn(machinePath(SAW), plant, keycloak); await pass(1000); const reads = plant.calls.length; vi.setSystemTime(now + 900000); await pass(5000); expect(keycloak.count('token')).toBe(1); expect(plant.calls).toHaveLength(reads + 1);
  });
});
describe('fine della sessione al rinnovo', () => {
  it.each([['rifiuto', () => keycloak.once('token', () => new Response('{"error":"invalid_grant"}', { status: 400, headers: { 'Content-Type': 'application/json' } })), 1],
    ['risposta persa dopo l’uso', () => keycloak.once('token', () => { keycloak.renewed(); throw new TypeError('rete'); }), 2]])('%s: sessione finita, senza altre richieste', async (_name, prepare, requests) => {
    keycloak = new Keycloak('maintenance'); const { seen } = await openSignedIn(machinePath(SAW), plant, keycloak); await pass(); prepare(); await pass(250000); expect(seen.session!.status).toBe('ended'); expect(seen.session!.token()).toBeUndefined();
    const reads = plant.calls.length; await pass(600000); expect(keycloak.count('token')).toBe(requests); expect(plant.calls).toHaveLength(reads);
  });
  it('un rinnovo che termina dopo un 401 non riporta la persona in memoria', async () => {
    keycloak = new Keycloak('maintenance'); const { seen, manager } = await openSignedIn(machinePath(SAW), plant, keycloak); await pass(); let answer!: () => void; keycloak.once('token', () => new Promise(resolve => { answer = () => resolve(keycloak.renewed()); }));
    await pass(240000); plant.respond('GET', '/api/', () => new Response('{}', { status: 401 })); await pass(5000); expect(seen.session!.status).toBe('ended'); answer(); await pass();
    expect(await manager.getUser()).toBeNull(); expect(seen.session!.status).toBe('ended'); expect(seen.session!.token()).toBeUndefined();
  });
  it('un rinnovo che termina dopo l’uscita non riporta la persona in memoria', async () => {
    keycloak = new Keycloak('maintenance'); const { seen, manager } = await openSignedIn(machinePath(SAW), plant, keycloak); await pass(); let answer!: () => void; keycloak.once('token', () => new Promise(resolve => { answer = () => resolve(keycloak.renewed()); }));
    await pass(240000); click('Esci'); await pass(); answer(); await pass(); expect(await manager.getUser()).toBeNull(); expect(seen.session!.user).toBeNull(); expect(seen.session!.token()).toBeUndefined();
  });
});
