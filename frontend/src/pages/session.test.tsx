import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { machinePath } from '../routing';
import { elapse, pass } from '../test/app';
import { Keycloak, openSignedIn } from '../test/keycloak';
import { Plant } from '../test/plant';
import { demo, jsonResponse } from '../test/productionFixtures';
import { attempt } from '../test/reservationFixtures';
// Sessione finita, comandi, attesa di un ruolo e uscita, con libreria di accesso e applicazione vere.
let plant: Plant; let keycloak: Keycloak;
const now = Date.parse('2026-12-26T10:00:00Z'); const SAW = machinePath('MC-SAW-01'); const text = 'Rumore anomalo';
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name })); const field = () => screen.getByLabelText('Descrizione');
const notice = () => screen.queryByRole('heading', { name: 'Sessione scaduta' }); const menu = () => within(screen.getByRole('navigation', { name: 'Navigazione principale' })).getAllByRole('link').map(link => link.textContent);
const refuse = () => keycloak.once('token', () => jsonResponse({ error: 'invalid_grant' }, 400)); const unauthorized = () => new Response('{}', { status: 401 });
function late() { let answer!: () => void; keycloak.once('token', () => new Promise(resolve => { answer = () => resolve(keycloak.renewed()); })); return () => answer(); }
function fill() { fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'BREAKDOWN' } }); fireEvent.change(field(), { target: { value: text } }); }
function send() { fill(); click('Registra il fermo 1'); click('Conferma fermo'); }
async function machine() { keycloak = new Keycloak('maintenance'); const page = await openSignedIn(SAW, plant, keycloak); await pass(); return page; }
beforeEach(() => { vi.useFakeTimers({ now }); plant = new Plant(); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('sessione finita: la pagina già aperta resta', () => {
  it('401: modulo e dati restano; menu e identità scompaiono e le letture si fermano', async () => {
    const store = vi.spyOn(Storage.prototype, 'setItem'); await machine(); fill(); const written = field(); plant.respond('GET', '/api/', unauthorized); await pass(5000);
    expect(notice()).toBeInTheDocument(); expect(screen.getAllByRole('alert')).toHaveLength(1); expect(screen.getByRole('alert')).toHaveTextContent('I dati già letti restano visibili, ma possono non essere più attuali. Se stavi compilando un modulo, copia il testo: dopo l’accesso va ricompilato.');
    expect(field()).toBe(written); expect(written).toHaveValue(text); expect(written).toBeEnabled(); expect(screen.getByText('Nessun fermo registrato.')).toBeInTheDocument(); expect(screen.queryByRole('navigation')).not.toBeInTheDocument(); expect(screen.queryByText('Persona demo')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Esci' })).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Aggiorna' })).toBeDisabled(); const reads = plant.calls.length; await elapse(600000); expect(plant.calls).toHaveLength(reads); expect(keycloak.count('token')).toBe(0); expect(store).not.toHaveBeenCalled();
  });
  it('rinnovo rifiutato: stesso avviso e modulo conservato; il focus resta nel campo', async () => {
    await machine(); fill(); field().focus(); refuse(); await elapse(240000); expect(notice()).toBeInTheDocument(); expect(field()).toHaveValue(text); expect(field()).toHaveFocus();
  });
  it('se il focus è andato perso passa all’avviso', async () => { await machine(); refuse(); await elapse(240000); expect(screen.getByRole('alert')).toHaveFocus(); });
  it('un rinnovo che termina dopo il 401 non ripristina la sessione né toglie l’avviso', async () => {
    const { manager } = await machine(); fill(); const answer = late(); await elapse(240000); plant.respond('GET', '/api/', unauthorized); await pass(5000); answer(); await pass();
    expect(await manager.getUser()).toBeNull(); expect(notice()).toBeInTheDocument(); expect(field()).toHaveValue(text);
  });
  it('Accedi di nuovo riporta a questa pagina; con Keycloak spento il modulo resta e la pagina lo dice', async () => {
    const { enter } = await machine(); fill(); refuse(); await elapse(240000); keycloak.up = false; click('Accedi di nuovo'); await pass(); expect(enter).not.toHaveBeenCalled(); expect(field()).toHaveValue(text);
    expect(screen.getByRole('alert')).toHaveTextContent('Keycloak non è raggiungibile'); keycloak.up = true; click('Accedi di nuovo'); await pass(); expect(enter).toHaveBeenCalledExactlyOnceWith({ state: { returnTo: SAW } }); expect(field()).toHaveValue(text);
  });
  it('aprire un’altra pagina mostra la richiesta di accesso, senza login automatico né chiamate', async () => {
    const { enter } = await machine(); refuse(); await elapse(240000); const calls = plant.calls.length; fireEvent.click(screen.getByRole('link', { name: 'Tutte le macchine' })); await pass();
    expect(screen.getByRole('heading', { name: 'Accedi a ProtoForge' })).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Accedi di nuovo' })).toBeEnabled(); expect(enter).not.toHaveBeenCalled(); expect(plant.calls).toHaveLength(calls);
  });
});
describe('sessione finita, da una pagina all’altra con la stessa guardia', () => {
  it('la pagina nuova non si apre e quella lasciata non torna compilata', async () => {
    keycloak = new Keycloak('production'); const { enter } = await openSignedIn('/commesse', plant, keycloak); await pass(); refuse(); await elapse(240000); expect(notice()).toBeInTheDocument(); fireEvent.click(screen.getByRole('link', { name: 'Nuova commessa' })); await pass();
    expect(screen.getByRole('heading', { name: 'Accedi a ProtoForge' })).toBeInTheDocument(); expect(screen.queryByRole('textbox')).not.toBeInTheDocument(); expect(enter).not.toHaveBeenCalled();
  });
});
describe('sessione finita con un comando in corso', () => {
  it('una risposta che arriva dopo si mostra, senza riletture', async () => {
    await machine(); refuse(); await elapse(235000); const release = plant.slow('PUT', '/stoppages/'); send(); await pass(6000); expect(notice()).toBeInTheDocument(); const calls = plant.calls.length; release(); await pass();
    expect(screen.getByRole('heading', { name: 'Registrato' })).toBeInTheDocument(); await elapse(60000); expect(plant.calls).toHaveLength(calls);
  });
  it('un esito incerto resta incerto: niente riletture, niente Ripeti, controllo dopo l’accesso', async () => {
    await machine(); refuse(); await elapse(235000); let lose!: () => void; plant.once('PUT', '/stoppages/', () => new Promise((_resolve, reject) => { lose = () => reject(new TypeError('rete')); })); send(); await pass(6000); const calls = plant.calls.length; lose(); await pass();
    const outcome = screen.getByRole('heading', { name: /^Esito incerto/ }).closest('[role="alert"]')!; expect(outcome).toHaveTextContent('Dopo l’accesso controlla se risulta registrato prima di ripeterlo.'); expect(outcome).not.toHaveTextContent('Usa Aggiorna');
    expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument(); await elapse(60000); expect(plant.calls).toHaveLength(calls);
  });
  it('un esito già ripetibile non offre più Ripeti a sessione finita', async () => {
    await machine(); plant.lostBefore('PUT', '/stoppages/'); refuse(); send(); await pass(); expect(screen.getByRole('button', { name: 'Ripeti' })).toBeInTheDocument(); await elapse(240000); expect(notice()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument(); expect(screen.getByText('Dopo l’accesso controlla se risulta registrato prima di ripeterlo.')).toBeInTheDocument(); expect(plant.commands()).toHaveLength(1);
  });
  it('401 al primo invio: rifiuto certo, modulo conservato, nessun reinvio', async () => {
    await machine(); plant.respond('PUT', '/stoppages/', unauthorized); send(); await pass(); expect(screen.getByRole('heading', { name: /^Non eseguito/ })).toBeInTheDocument(); expect(notice()).toBeInTheDocument(); expect(field()).toHaveValue(text); await elapse(60000); expect(plant.commands()).toHaveLength(1);
  });
  it('401 dopo Ripeti: l’esito del primo invio resta incerto', async () => {
    await machine(); plant.lostBefore('PUT', '/stoppages/'); send(); await pass(); plant.respond('PUT', '/stoppages/', unauthorized); click('Ripeti'); await pass(); expect(screen.getByRole('heading', { name: /^Esito incerto/ })).toBeInTheDocument();
    expect(screen.getByText('Dopo l’accesso controlla se risulta registrato prima di ripeterlo.')).toBeInTheDocument(); expect(plant.commands()).toHaveLength(2);
  });
  it('Ripeti in attesa di un rinnovo che fallisce: non parte e il primo invio resta incerto', async () => {
    await machine(); plant.lostBefore('PUT', '/stoppages/'); send(); await pass(); refuse(); vi.setSystemTime(now + 900000); click('Ripeti'); await pass(); expect(plant.commands()).toHaveLength(1);
    const outcome = screen.getByRole('heading', { name: /^Esito incerto/ }).closest('[role="alert"]')!; expect(outcome).toHaveTextContent('Dopo l’accesso controlla se risulta registrato prima di ripeterlo.'); expect(outcome).not.toHaveTextContent('non è stato inviato');
  });
  it('una riserva confermata mentre la sessione finisce si mostra nella commessa', async () => {
    localStorage.clear(); keycloak = new Keycloak('production'); const reserved = attempt(); plant.respond('GET', '/work-orders/', () => jsonResponse({ ...demo.examples.createdResponse, id: reserved.workOrderId })); plant.respond('GET', '/work-orders/', () => jsonResponse({ ...demo.examples.createdResponse, id: reserved.workOrderId }));
    await openSignedIn(`/commesse/${reserved.workOrderId}`, plant, keycloak); await pass(); refuse(); await elapse(235000); let answer!: () => void; plant.once('POST', '/material-reservations', () => new Promise(resolve => { answer = () => resolve(jsonResponse(reserved)); }));
    click('Richiedi materiali'); await pass(6000); expect(notice()).toBeInTheDocument(); answer(); await pass(); expect(screen.getByRole('heading', { name: 'Riserva confermata' })).toBeInTheDocument(); expect(screen.getByRole('link', { name: 'il tentativo' })).toHaveAttribute('href', `/commesse/${reserved.workOrderId}/riserve/${reserved.requestId}`);
    expect(plant.commands()).toHaveLength(1); localStorage.clear();
  });
  it('un comando dato a sessione finita non parte e la pagina lo dice', async () => {
    await machine(); refuse(); await elapse(240000); send(); await pass(); expect(plant.commands()).toHaveLength(0); expect(screen.getByRole('heading', { name: /^Non eseguito/ }).closest('[role="alert"]')).toHaveTextContent('Il comando non è stato inviato.'); expect(field()).toHaveValue(text);
  });
  it('la commessa creata mentre la sessione finisce si mostra con il suo ID', async () => {
    keycloak = new Keycloak('production'); await openSignedIn('/commesse/nuova', plant, keycloak); await pass(); refuse(); await elapse(235000); const { create, createdResponse } = demo.examples;
    let answer!: () => void; plant.once('POST', '/work-orders', () => new Promise(resolve => { answer = () => resolve(jsonResponse(createdResponse, 201)); }));
    ['Codice commessa', 'Quantità', 'ID specifica', 'Revisione', 'ID preventivo'].forEach((_label, index) => { const input = screen.getAllByRole('textbox')[index]; fireEvent.change(input, { target: { value: String([create.code, create.quantity, create.specificationId, create.specificationRevision, create.quoteId][index]) } }); });
    click('Crea commessa'); await pass(6000); expect(notice()).toBeInTheDocument(); answer(); await pass(); expect(screen.getByRole('heading', { name: 'Commessa salvata' })).toBeInTheDocument(); expect(screen.getByText(createdResponse.id)).toBeInTheDocument(); expect(plant.commands()).toHaveLength(1);
  });
});
describe('comando inviato con il token scaduto e un rinnovo in corso', () => {
  const back = () => { vi.setSystemTime(now + 900000); act(() => { document.dispatchEvent(new Event('visibilitychange')); }); };
  it('attende il rinnovo e parte una volta sola', async () => {
    await machine(); fill(); click('Registra il fermo 1'); const answer = late(); back(); click('Conferma fermo'); await pass(4000); expect(plant.commands()).toHaveLength(0); expect(screen.getByRole('status')).toHaveTextContent('Invio in corso');
    answer(); await pass(); expect(plant.commands()).toHaveLength(1); expect(screen.getByRole('heading', { name: 'Registrato' })).toBeInTheDocument(); await elapse(60000); expect(plant.commands()).toHaveLength(1);
  });
  it.each([['rifiutato', refuse, 0], ['senza risposta per 30 secondi', () => { keycloak.up = false; }, 30000]])('rinnovo %s: non parte e la pagina lo dice', async (_name, prepare, wait) => {
    await machine(); fill(); click('Registra il fermo 1'); prepare(); back(); click('Conferma fermo'); await elapse(wait); await pass(); expect(plant.commands()).toHaveLength(0);
    expect(screen.getByRole('heading', { name: /^Non eseguito/ }).closest('[role="alert"]')).toHaveTextContent('Il comando non è stato inviato.'); expect(notice()).toBeInTheDocument(); expect(field()).toHaveValue(text); keycloak.up = true; await elapse(60000); expect(plant.commands()).toHaveLength(0);
  });
  it('con il token ancora valido parte subito, anche mentre si rinnova', async () => {
    await machine(); fill(); click('Registra il fermo 1'); late(); await elapse(240000); expect(keycloak.count('token')).toBe(1); click('Conferma fermo'); expect(plant.commands()).toHaveLength(1);
  });
});
describe('comando dato al ritorno da una sospensione, con il rinnovo già cominciato', () => {
  const asleep = () => vi.setSystemTime(Date.now() + 600000); const ready = async () => { await machine(); fill(); click('Registra il fermo 1'); };
  it('la richiesta sospesa riesce: parte una volta sola', async () => {
    await ready(); const answer = late(); await elapse(240000); asleep(); click('Conferma fermo'); await pass(4000); expect(plant.commands()).toHaveLength(0); expect(screen.getByRole('status')).toHaveTextContent('Invio in corso');
    answer(); await pass(); expect(plant.commands()).toHaveLength(1); await elapse(60000); expect(plant.commands()).toHaveLength(1); expect(keycloak.count('token')).toBe(1);
  });
  it('i tentativi fallivano e Keycloak è tornato: parte una volta sola', async () => {
    await ready(); keycloak.up = false; await elapse(250000); asleep(); keycloak.up = true; click('Conferma fermo'); await pass(); expect(plant.commands()).toHaveLength(1); expect(notice()).not.toBeInTheDocument(); await elapse(60000); expect(plant.commands()).toHaveLength(1);
  });
  it.each([['rifiutato', () => { keycloak.up = true; refuse(); }, 0], ['senza risposta per 30 secondi', () => undefined, 30000]])('rinnovo %s: non parte e la pagina lo dice', async (_name, prepare, wait) => {
    await ready(); keycloak.up = false; await elapse(250000); asleep(); prepare(); click('Conferma fermo'); await elapse(wait); await pass(); expect(plant.commands()).toHaveLength(0);
    expect(screen.getByRole('heading', { name: /^Non eseguito/ }).closest('[role="alert"]')).toHaveTextContent('Il comando non è stato inviato.'); expect(notice()).toBeInTheDocument(); expect(field()).toHaveValue(text); keycloak.up = true; await elapse(60000); expect(plant.commands()).toHaveLength(0);
  });
});
describe('attesa di un ruolo che apre pagine', () => {
  const waiting = () => screen.queryByRole('heading', { level: 1, name: 'In attesa di abilitazione' });
  const paths = ['/', '/commesse', '/diagnostica', '/inesistente', '/commesse/non-uuid', SAW];
  it.each([[], ['inventory']].flatMap(roles => paths.map(path => [roles, path] as const)))('ruoli %j da %s: solo l’attesa, nessuna chiamata', async (roles, path) => {
    keycloak = new Keycloak(...roles); await openSignedIn(path, plant, keycloak); await pass(); expect(waiting()).toBeInTheDocument(); expect(screen.getAllByRole('heading')).toHaveLength(1); expect(menu()).toEqual(['Inizio']);
    expect(screen.getByRole('main')).toHaveTextContent('Comunica all’amministratore il nome utente persona-demo.'); expect(screen.getByRole('button', { name: 'Esci' })).toBeEnabled(); expect(plant.calls).toHaveLength(0);
  });
  it('il callback si completa prima dell’attesa e porta alla pagina di partenza', async () => {
    keycloak = new Keycloak(); await openSignedIn('/auth/callback', plant, keycloak, { returnTo: SAW }); await pass(); expect(waiting()).toBeInTheDocument(); keycloak.roles = ['maintenance']; click('Controlla di nuovo'); await pass();
    expect(waiting()).not.toBeInTheDocument(); expect(screen.getByRole('heading', { level: 1, name: 'Macchina MC-SAW-01' })).toBeInTheDocument(); expect(menu()).toEqual(['Inizio', 'Manutenzione']); expect(screen.getByRole('main')).toHaveFocus();
  });
  it('senza novità e con Keycloak spento lo dice e resta sulla pagina', async () => {
    keycloak = new Keycloak(); await openSignedIn('/', plant, keycloak); await pass(); click('Controlla di nuovo'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Il tuo account non ha ancora un ruolo che apre le pagine di ProtoForge.');
    keycloak.up = false; click('Controlla di nuovo'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Keycloak non risponde. Riprova fra poco.'); expect(waiting()).toBeInTheDocument();
  });
  it('«Controlla di nuovo» durante il rinnovo automatico non invia una seconda richiesta', async () => {
    keycloak = new Keycloak(); await openSignedIn('/', plant, keycloak); await pass(); const answer = late(); await elapse(240000); click('Controlla di nuovo'); click('Controlla di nuovo'); await pass(); expect(keycloak.count('token')).toBe(1); keycloak.roles = ['maintenance']; answer(); await pass(); expect(waiting()).not.toBeInTheDocument(); expect(keycloak.count('token')).toBe(1);
  });
  it('un ruolo tolto mentre si lavora porta all’attesa al rinnovo successivo, con il focus', async () => {
    await machine(); keycloak.roles = []; await elapse(239000); expect(waiting()).not.toBeInTheDocument(); await pass(1000); expect(waiting()).toBeInTheDocument(); expect(waiting()!.closest('section')).toHaveFocus();
  });
  it('se il controllo è rifiutato la sessione finisce e si può rientrare', async () => {
    keycloak = new Keycloak(); await openSignedIn('/commesse', plant, keycloak); await pass(); refuse(); click('Controlla di nuovo'); await pass(); expect(waiting()).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Accedi di nuovo' })).toBeEnabled();
  });
});
describe('uscita', () => {
  const order = () => keycloak.transport.mock.calls.map(([url]) => String(url).split('/').at(-1));
  it('revoca il solo refresh token e poi chiude la sessione di Keycloak con l’ID token', async () => {
    const { leave } = await machine(); click('Esci'); await pass(); expect(keycloak.calls.map(({ path, body }) => [path, body.get('token'), body.get('token_type_hint')])).toEqual([['revoke', 'refresh-1', 'refresh_token']]);
    expect(leave).toHaveBeenCalledExactlyOnceWith({ id_token_hint: 'id-di-prova', post_logout_redirect_uri: 'http://localhost:5173/', state: { logout: true } }); expect(order().at(-1)).toBe('openid-configuration');
  });
  it('durante l’uscita la pagina non parla di accesso', async () => {
    await machine(); click('Esci'); await pass(); expect(screen.getByRole('heading', { level: 1, name: 'Attendi un momento' })).toBeInTheDocument(); expect(screen.getByText('Uscita in corso…')).toBeInTheDocument();
    expect(screen.queryByText(/[Aa]ccesso/)).not.toBeInTheDocument(); expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it.each([['5xx', () => new Response('', { status: 503 })], ['rete', () => { throw new TypeError('rete'); }]])('revoca non riuscita (%s) con Keycloak raggiungibile: l’uscita prosegue', async (_name, answer) => {
    const { leave } = await machine(); keycloak.once('revoke', answer); click('Esci'); await pass(); expect(leave).toHaveBeenCalledOnce();
  });
  it('Keycloak spento: la sessione locale si chiude e la pagina dice che l’uscita remota non è confermata', async () => {
    const { leave, manager, seen } = await machine(); keycloak.up = false; click('Esci'); await pass(); expect(leave).not.toHaveBeenCalled(); expect(screen.getByText('Sessione locale chiusa. Non è stato possibile confermare l’uscita da Keycloak.')).toBeInTheDocument();
    expect(await manager.getUser()).toBeNull(); expect(seen.session!.user).toBeNull(); expect(screen.queryByText('Persona demo')).not.toBeInTheDocument(); expect(screen.queryByLabelText('Descrizione')).not.toBeInTheDocument();
  });
  it('un rinnovo che termina dopo l’uscita non ripristina la sessione', async () => {
    const { manager, seen } = await machine(); const answer = late(); await elapse(240000); keycloak.up = false; click('Esci'); await pass(); answer(); await pass(); expect(await manager.getUser()).toBeNull(); expect(seen.session!.user).toBeNull(); expect(seen.session!.token()).toBeUndefined();
  });
});
