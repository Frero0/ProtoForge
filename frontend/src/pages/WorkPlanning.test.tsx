import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PF026, PFD005, Plant, planning } from '../test/plant';
import { openApp, pass } from '../test/app';
import { fakeSession } from '../test/session';
import { jsonResponse } from '../test/productionFixtures';
import { planPath } from '../routing';
let plant: Plant;
const A = { machineId: 'MC-SAW-01', operatorId: 'OP-01' }; const B = { machineId: 'MC-SAW-02', operatorId: 'OP-02' };
const button = (name: string | RegExp) => screen.getByRole('button', { name }); const click = (name: string | RegExp) => fireEvent.click(button(name));
const choose = ({ machineId, operatorId }: typeof A) => { for (const id of [machineId, operatorId]) fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${id} `) })); };
async function open(id = PF026) { const page = openApp(planPath(id), plant); await pass(); return page; }
async function assign(pair: typeof A, code = 'CUT') { choose(pair); click(new RegExp(`^(Assegna|Riassegna) ${code}$`)); await pass(); }
async function complete(code = 'CUT') { click(`Completa ${code}`); click('Conferma completamento'); await pass(); }
const cut = () => plant.order(PF026).operations[0]; const item = (code: string) => screen.getByRole('heading', { level: 3, name: `Lavorazione ${code} ${code}` }).closest('li')!;
beforeEach(() => { vi.useFakeTimers(); plant = new Plant(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('piano e risorse', () => {
  it('mostra stati, prossima lavorazione, storico e risorse nei tre gruppi, senza lettura periodica né comandi al montaggio', async () => {
    plant.stop('MC-CNC-02'); plant.assign(PF026, 1, A); plant.assign(PF026, 1, B); await open();
    for (const state of ['Assegnata', 'prossima']) expect(within(item('CUT')).getByText(state)).toBeInTheDocument();
    expect(within(item('DRILL')).getByText('Da assegnare')).toBeInTheDocument(); expect(within(item('DRILL')).queryByText('prossima')).not.toBeInTheDocument();
    const [first, second, ...others] = within(within(item('CUT')).getByRole('group')).getAllByRole('listitem'); expect(others).toHaveLength(0);
    expect(first).toHaveTextContent(/^MC-SAW-01 \(Sega a nastro 1\) e OP-01 \(Operatore dimostrativo 1\)22 dicembre 2026, 08:00:\d\d UTC, versione 1$/);
    expect(second).toHaveTextContent(/^MC-SAW-02 \(Sega a nastro 2\) e OP-02 \(Operatore dimostrativo 2\)22 dicembre 2026, 08:00:\d\d UTC, versione 2$/);
    expect(first.querySelector('time')).toHaveAttribute('datetime', cut().assignments[0].assignedAt);
    const unsuitable = screen.getByRole('group', { name: 'Macchina: Non compatibili' });
    expect(within(unsuitable).getByRole('radio', { name: /MC-CNC-02 .*non esegue CUT; ferma/ })).toBeEnabled();
    expect(screen.getAllByRole('radio')).toHaveLength(planning.machines.length + planning.operators.length);
    const reads = plant.calls.length; await pass(120000); expect(plant.calls).toHaveLength(reads); expect(plant.commands()).toHaveLength(0);
  });
  it('segnala la riserva mancante ma lascia al servizio il rifiuto', async () => {
    plant.order(PF026).reserved = false; await open(); expect(screen.getByRole('link', { name: /richiedi la riserva/ })).toHaveAttribute('href', `/commesse/${PF026}`);
    await assign(A); expect(screen.getByRole('alert')).toHaveTextContent('Prima di assegnare serve una riserva materiali confermata.'); expect(plant.count('PUT')).toBe(1);
  });
  it('la scelta mancante si segnala sul campo, con il focus e senza invio', async () => {
    await open(); click('Assegna CUT'); expect(screen.getByText('Scegli una macchina.')).toBeInTheDocument(); expect(screen.getByRole('radio', { name: /^MC-SAW-01 / })).toHaveFocus();
    fireEvent.click(screen.getByRole('radio', { name: /^MC-SAW-01 / })); click('Assegna CUT'); expect(screen.getByRole('radio', { name: /^OP-01 / })).toHaveFocus(); expect(plant.commands()).toHaveLength(0);
  });
  it.each([['macchina incompatibile', PF026, { machineId: 'MC-DRL-01', operatorId: 'OP-02' }, 'La macchina non può eseguire questa lavorazione.'],
    ['operatore non qualificato', PF026, { machineId: 'MC-SAW-01', operatorId: 'OP-04' }, 'L’operatore non è qualificato per questa lavorazione.'],
    ['macchina ferma', PFD005, { machineId: 'MC-CNC-02', operatorId: 'OP-04' }, 'La macchina è ferma.']])('rifiuto reale: %s', async (_name, id, pair, message) => {
      plant.stop('MC-CNC-02'); await open(id); await assign(pair, id === PF026 ? 'CUT' : 'MILL'); expect(screen.getByRole('alert')).toHaveTextContent(message); expect(plant.count('PUT')).toBe(1);
      expect(plant.order(id).operations[0].status).toBe('UNASSIGNED');
    });
  it('macchina e operatore occupati altrove danno due rifiuti distinti', async () => {
    plant.assign(PFD005, 1, { machineId: 'MC-CNC-01', operatorId: 'OP-05' }); await open();
    expect(within(screen.getByRole('group', { name: 'Macchina: Occupati o fermi' })).getByText(/in uso per PF-DEMO-005/)).toBeInTheDocument();
    await assign({ machineId: 'MC-CNC-01', operatorId: 'OP-02' }); expect(screen.getByRole('alert')).toHaveTextContent('La macchina è impegnata in un’altra lavorazione.');
    await assign({ machineId: 'MC-SAW-01', operatorId: 'OP-05' }); expect(screen.getByRole('alert')).toHaveTextContent('L’operatore è impegnato in un’altra lavorazione.');
  });
  it('una lavorazione successiva si può scegliere e il servizio la rifiuta', async () => {
    await open(); fireEvent.change(screen.getByLabelText('Lavorazione'), { target: { value: '2' } }); await assign({ machineId: 'MC-DRL-01', operatorId: 'OP-01' }, 'DRILL');
    expect(screen.getByRole('alert')).toHaveTextContent('Prima va completata la lavorazione precedente.');
  });
  it('dopo un rifiuto certo rilegge lo stato, non ripete il comando e non offre Ripeti', async () => {
    await open(); plant.problem('PUT', 'assignment', 'OPERATION_ALREADY_COMPLETED', planning); const reads = plant.count('GET', 'work-plan'); await assign(A);
    expect(screen.getByRole('alert')).toHaveTextContent('Non eseguito'); expect(plant.count('GET', 'work-plan')).toBe(reads + 1); await pass(60000);
    expect(plant.count('PUT')).toBe(1); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument();
  });
  it.each([['ORDER_NOT_FOUND', 'Commessa non trovata.'], ['DATABASE_UNAVAILABLE', 'Il database di Produzione non è disponibile.']])('lettura %s', async (code, message) => {
    for (let i = 0; i < 2; i++) plant.problem('GET', 'work-plan', code, planning); await open(); expect(screen.getByRole('alert')).toHaveTextContent(message);
  });
  it('403 nega l’accesso e conserva la sessione; 401 la termina', async () => {
    for (let i = 0; i < 2; i++) plant.respond('GET', 'work-plan', () => jsonResponse({}, 403)); const { value } = await open();
    expect(screen.getByRole('alert')).toHaveTextContent('Accesso negato'); expect(value.expire).not.toHaveBeenCalled();
    plant.respond('GET', 'work-plan', () => jsonResponse({}, 401)); click('Aggiorna'); await pass(); expect(value.expire).toHaveBeenCalledOnce();
  });
  it('una risposta incoerente non viene mostrata', async () => {
    const wrong = planning.semanticCounterexamples.find(entry => entry.id === 'next-sequence-wrong')!.value;
    for (let i = 0; i < 2; i++) plant.respond('GET', 'work-plan', () => jsonResponse(wrong)); await open();
    expect(screen.getByRole('alert')).toHaveTextContent('Produzione ha restituito una risposta inattesa.'); expect(screen.queryByText('PF-026')).not.toBeInTheDocument();
  });
  it('un ID malformato si ferma senza login né chiamate', async () => {
    const { value } = openApp('/commesse/non-uuid/lavorazioni', plant, fakeSession({ status: 'anonymous' })); await pass();
    expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument(); expect(value.login).not.toHaveBeenCalled(); expect(plant.calls).toHaveLength(0);
  });
});
describe('presentazione', () => {
  it('più di due lavorazioni: descrizione prima del codice, una sola prossima, nomi solo per gli ID presenti nell’elenco', async () => {
    plant.orders.delete(PF026); plant.add(PF026, 'PF-026', 12500, ['CUT', 'DRILL', 'MILL', 'DRILL', 'CUT']); plant.assign(PF026, 1, A); plant.complete(PF026, 1); plant.assign(PF026, 2, { machineId: 'MC-DRL-01', operatorId: 'OP-01' });
    const done = cut(); for (const old of [done.assignments[0], done.completion!]) Object.assign(old, { machineId: 'MC-OLD-01' }); await open();
    const items = screen.getAllByRole('heading', { level: 3 }).map(title => title.closest('li')!); expect(items).toHaveLength(5); expect(screen.getAllByText('prossima')).toHaveLength(1);
    expect(items[0]).toHaveTextContent(/^1Lavorazione CUT CUTCompletataMacchinaMC-OLD-01 OperatoreOP-01 Operatore dimostrativo 1Completata il22 dicembre 2026, 08:00:\d\d UTC/);
    expect(items[1]).toHaveTextContent(/^2Lavorazione DRILL DRILLAssegnata prossimaMacchinaMC-DRL-01 Trapano a colonna 1OperatoreOP-01 Operatore dimostrativo 1/);
    expect(items.slice(2).every(entry => within(entry).getByText('Da assegnare'))).toBe(true); expect(screen.getByText('12.500 pezzi')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Lavorazione')).getAllByRole('option').map(option => option.textContent)).toEqual(['2. Lavorazione DRILL (DRILL), prossima', '3. Lavorazione MILL (MILL)', '4. Lavorazione DRILL (DRILL)', '5. Lavorazione CUT (CUT)']);
    click('Completa DRILL'); expect(screen.getByRole('dialog')).toHaveTextContent('tutti i 12.500 pezzi'); expect(screen.getByRole('dialog').closest('li')).toBe(items[1]);
  });
  it('conferma ed esito stanno accanto all’azione: nella lavorazione completata oppure dopo il modulo', async () => {
    await open(); await assign(A); const send = button('Riassegna CUT'); const saved = screen.getByRole('status');
    expect(saved.closest('li')).toBeNull(); expect(send.compareDocumentPosition(saved) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await complete(); expect(screen.getByRole('status').closest('li')).toBe(item('CUT')); expect(screen.getByRole('status')).toHaveFocus();
    // Il modulo sparisce con l'ultima lavorazione, l'esito di un'assegnazione no.
    plant.assign(PF026, 2, { machineId: 'MC-DRL-01', operatorId: 'OP-01' }); click('Aggiorna'); await pass(); plant.meanwhile('PUT', 'assignment', () => plant.complete(PF026, 2));
    await assign({ machineId: 'MC-CNC-02', operatorId: 'OP-03' }, 'DRILL'); expect(screen.queryByRole('radio')).not.toBeInTheDocument(); expect(screen.getByRole('alert')).toHaveTextContent('La lavorazione è già completata');
  });
  it('codici eseguiti e qualifiche accompagnano ogni risorsa; quelle non adatte restano selezionabili', async () => {
    plant.stop('MC-CNC-02'); await open(); expect(screen.getByRole('radio', { name: 'MC-CNC-02 Centro di lavoro 2 non esegue CUT; ferma Esegue DRILL, MILL' })).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'OP-04 Operatore dimostrativo 4 non qualificato per CUT Qualifiche: MILL' })).toBeEnabled(); expect(screen.getAllByRole('radio').every(radio => !(radio as HTMLInputElement).disabled)).toBe(true);
  });
});
describe('assegnazione, riassegnazione e completamento', () => {
  it('percorre la sequenza di PF-026 fino all’ultima lavorazione', async () => {
    await open(); await assign(A); expect(screen.getByRole('status')).toHaveTextContent('CUT è assegnata a MC-SAW-01 e OP-01.');
    await assign(B); expect(screen.getByRole('status')).toHaveTextContent('CUT è assegnata a MC-SAW-02 e OP-02.'); expect(cut().version).toBe(2);
    await complete(); expect(screen.getByRole('status')).toHaveTextContent('CUT è completata con MC-SAW-02 e OP-02.'); expect(screen.getAllByRole('radio').every(radio => !(radio as HTMLInputElement).checked)).toBe(true);
    await assign({ machineId: 'MC-DRL-01', operatorId: 'OP-01' }, 'DRILL'); await complete('DRILL');
    expect(screen.getByText(/Tutte le lavorazioni sono completate/)).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /^Assegna/ })).not.toBeInTheDocument(); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('doppio clic: un solo invio, nessun successo prima della risposta', async () => {
    await open(); const release = plant.slow('PUT', 'assignment'); choose(A); const send = button('Assegna CUT');
    // Due invii nello stesso istante, prima che il pulsante si disabiliti.
    act(() => { send.click(); send.click(); }); await pass(); expect(plant.count('PUT')).toBe(1);
    expect(screen.getByRole('status')).toHaveTextContent('Invio in corso'); expect(screen.queryByText(/Registrato/)).not.toBeInTheDocument(); expect(send).toBeDisabled();
    release(); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Registrato'); expect(plant.count('PUT')).toBe(1);
  });
  it('la conferma del completamento mostra lavorazione, macchina e operatore; annullarla non invia nulla', async () => {
    plant.assign(PF026, 1, A); await open(); click('Completa CUT'); const dialog = screen.getByRole('dialog', { name: 'Confermi il completamento di CUT?' });
    expect(dialog).toHaveTextContent('1. Lavorazione CUT CUT'); for (const text of ['MC-SAW-01', 'OP-01']) expect(within(dialog).getByText(text)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Annulla' })).toHaveFocus(); fireEvent.click(within(dialog).getByRole('button', { name: 'Annulla' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); expect(button('Completa CUT')).toHaveFocus();
    click('Completa CUT'); fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' }); await pass(); expect(plant.commands()).toHaveLength(0); expect(cut().status).toBe('ASSIGNED');
  });
  it('doppio clic sulla conferma: un solo completamento e focus sull’esito', async () => {
    plant.assign(PF026, 1, A); await open(); click('Completa CUT'); const confirm = button('Conferma completamento'); confirm.focus();
    act(() => { confirm.click(); confirm.click(); }); await pass(); expect(plant.count('POST')).toBe(1); expect(screen.getByRole('status')).toHaveFocus();
  });
  it('se il piano cambia con la conferma aperta, la conferma sparisce', async () => {
    plant.assign(PF026, 1, A); await open(); click('Completa CUT'); plant.assign(PF026, 1, B); click('Aggiorna'); await pass();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); expect(plant.commands()).toHaveLength(0);
  });
  it('una risposta valida di forma ma con un’altra coppia non è una conferma', async () => {
    await open(); plant.respond('PUT', 'assignment', () => jsonResponse(planning.examples.operationAssigned)); await assign(A);
    expect(screen.getByRole('alert')).toHaveTextContent('risposta inattesa'); expect(screen.getByRole('alert')).toHaveTextContent('Esito incerto'); expect(button('Ripeti')).toBeEnabled();
  });
  it('un 401 sul comando termina la sessione senza riletture o ripetizioni', async () => {
    const { value } = await open(); plant.respond('PUT', 'assignment', () => jsonResponse({}, 401)); const reads = plant.count('GET'); await assign(A);
    expect(value.expire).toHaveBeenCalledOnce(); expect(plant.count('GET')).toBe(reads); expect(plant.count('PUT')).toBe(1);
  });
  it('con il token scaduto avvisa ma non blocca il comando', async () => {
    const start = Date.now() / 1000; openApp(planPath(PF026), plant, fakeSession({ roles: ['production'], expiresAt: start + 60, renewal: 'last' })); await pass(); await pass(55000);
    expect(screen.getByRole('alert')).toHaveTextContent('Sessione scaduta'); const reads = plant.count('GET'); await assign(A);
    expect(screen.getByText('CUT è assegnata a MC-SAW-01 e OP-01.')).toBeInTheDocument(); expect(plant.count('GET')).toBe(reads);
  });
});
describe('sequenze con un’altra persona', () => {
  const alert = () => screen.getByRole('alert');
  const versions = () => plant.commands().map(call => call.ifMatch); const sentAll = () => plant.commands().length;
  /** Ciò che segue ogni 412: nulla di registrato, piano riletto, cambiamenti elencati, nessun altro invio. */
  async function superseded(sent: number, ...texts: string[]) {
    expect(alert()).toHaveTextContent('questo invio non ha registrato nulla'); expect(alert()).toHaveTextContent('HTTP 412'); for (const text of texts) expect(alert()).toHaveTextContent(text);
    expect(screen.queryByText(/un’altra persona è intervenuta/)).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument();
    await pass(60000); expect(sentAll()).toBe(sent);
  }
  it('A1 al primo invio: 412, resta l’assegnazione altrui e la pagina la nomina', async () => {
    await open(); plant.meanwhile('PUT', 'assignment', () => plant.assign(PF026, 1, B)); await assign(A); expect(cut()).toMatchObject({ version: 1, assignments: [B] }); expect(versions()).toEqual(['"0"']);
    await superseded(1, 'MC-SAW-02 e OP-02 (versione 1)', 'Ora è assegnata a MC-SAW-02 e OP-02.', 'La versione inviata era 0, quella attuale è 1.'); expect(within(item('CUT')).getByText('MC-SAW-02')).toBeInTheDocument();
  });
  it('A1 fra la rilettura e Ripeti: stessa versione del primo invio, 412', async () => {
    await open(); plant.lostBefore('PUT', 'assignment'); await assign(A); expect(alert()).toHaveTextContent('Esito incerto');
    plant.meanwhile('PUT', 'assignment', () => plant.assign(PF026, 1, B)); click('Ripeti'); await pass();
    expect(cut()).toMatchObject({ version: 1, assignments: [B] }); expect(plant.commands().map(call => call.body)).toEqual([A, A]); expect(versions()).toEqual(['"0"', '"0"']);
    await superseded(2, 'MC-SAW-02 e OP-02 (versione 1)');
  });
  it('dopo il 412 le scelte restano: il nuovo invio parte dal gesto della persona, con la versione riletta', async () => {
    await open(); plant.meanwhile('PUT', 'assignment', () => plant.assign(PF026, 1, B)); await assign(A);
    for (const id of [A.machineId, A.operatorId]) expect(screen.getByRole('radio', { name: new RegExp(`^${id} `) })).toBeChecked();
    click('Riassegna CUT'); await pass(); expect(versions()).toEqual(['"0"', '"1"']); expect(cut()).toMatchObject({ version: 2, assignments: [B, A] }); expect(screen.getByRole('status')).toHaveTextContent('CUT è assegnata a MC-SAW-01 e OP-01.');
  });
  it('412 dopo Ripeti con il primo invio arrivato in ritardo: elenca tutte le assegnazioni, anche la propria', async () => {
    await open(); plant.lostBefore('PUT', 'assignment'); await assign(A); plant.meanwhile('PUT', 'assignment', () => { plant.assign(PF026, 1, A); plant.assign(PF026, 1, B); }); click('Ripeti'); await pass();
    expect(cut().version).toBe(2); await superseded(2, 'MC-SAW-01 e OP-01 (versione 1), MC-SAW-02 e OP-02 (versione 2)');
  });
  it('412 con rilettura fallita: nulla registrato, Aggiorna; i cambiamenti compaiono alla prima lettura riuscita', async () => {
    await open(); plant.meanwhile('PUT', 'assignment', () => plant.assign(PF026, 1, B)); plant.lostBefore('GET', 'work-plan'); await assign(A);
    const outcome = screen.getByRole('heading', { name: /^Non eseguito/ }).closest('[role="alert"]')!; expect(outcome).toHaveTextContent('questo invio non ha registrato nulla'); expect(outcome).toHaveTextContent('Se non compare, usa Aggiorna.');
    expect(outcome).not.toHaveTextContent('MC-SAW-02'); click('Aggiorna'); await pass(); await superseded(1, 'MC-SAW-02 e OP-02 (versione 1)');
  });
  it('412 con il token scaduto: nessuna rilettura, la pagina lo dice e invita ad Aggiorna', async () => {
    openApp(planPath(PF026), plant, fakeSession({ roles: ['production'], expiresAt: Date.now() / 1000 + 60 })); await pass(55000); const reads = plant.count('GET'); plant.meanwhile('PUT', 'assignment', () => plant.assign(PF026, 1, B)); await assign(A);
    const outcome = () => screen.getByRole('heading', { name: /^Non eseguito/ }).closest('[role="alert"]')!; expect(plant.count('GET')).toBe(reads); expect(outcome()).toHaveTextContent('questo invio non ha registrato nulla'); expect(outcome()).toHaveTextContent('usa Aggiorna');
    click('Aggiorna'); await pass(); expect(outcome()).toHaveTextContent('Ora è assegnata a MC-SAW-02 e OP-02.'); expect(plant.count('PUT')).toBe(1);
  });
  it('A2: il risultato c’era già dopo altri cambi: 200 senza effetto, con l’avviso', async () => {
    plant.assign(PF026, 1, A); await open(); plant.meanwhile('PUT', 'assignment', () => { plant.assign(PF026, 1, B); plant.assign(PF026, 1, A); }); await assign(A); expect(versions()).toEqual(['"1"']);
    expect(cut().version).toBe(3); expect(alert()).toHaveTextContent('Registrato, ma un’altra persona è intervenuta nel frattempo.'); expect(alert()).toHaveTextContent('Versione attesa 1, ricevuta 3.');
  });
  it('A3: lavorazione completata da altri: 409 OPERATION_ALREADY_COMPLETED, non 412', async () => {
    plant.assign(PF026, 1, A); await open(); plant.meanwhile('PUT', 'assignment', () => plant.complete(PF026, 1)); await assign(B); expect(versions()).toEqual(['"1"']);
    expect(alert()).toHaveTextContent('La lavorazione è già completata'); expect(alert()).toHaveTextContent('OPERATION_ALREADY_COMPLETED'); expect(cut()).toMatchObject({ status: 'COMPLETED', version: 2 }); await pass(60000); expect(sentAll()).toBe(1);
  });
  it('C1 al primo invio: 412, nessun completamento e la nuova coppia mostrata', async () => {
    plant.assign(PF026, 1, A); await open(); plant.meanwhile('POST', 'completion', () => plant.assign(PF026, 1, B)); await complete(); expect(cut()).toMatchObject({ status: 'ASSIGNED', version: 2 }); expect(versions()).toEqual(['"1"']);
    await superseded(1, 'MC-SAW-02 e OP-02 (versione 2)', 'Ora è assegnata a MC-SAW-02 e OP-02.'); await complete(); expect(versions()).toEqual(['"1"', '"2"']); expect(cut()).toMatchObject({ status: 'COMPLETED', version: 3 });
  });
  it('C1 fra la rilettura e Ripeti: stessa versione, 412', async () => {
    plant.assign(PF026, 1, A); await open(); plant.lostBefore('POST', 'completion'); await complete();
    plant.meanwhile('POST', 'completion', () => plant.assign(PF026, 1, B)); click('Ripeti'); await pass();
    expect(cut()).toMatchObject({ status: 'ASSIGNED', version: 2 }); expect(versions()).toEqual(['"1"', '"1"']); await superseded(2, 'MC-SAW-02 e OP-02 (versione 2)');
  });
  it('C2: riassegnata e completata da altri: 200 con il completamento esistente e la coppia diversa', async () => {
    plant.assign(PF026, 1, A); await open(); plant.meanwhile('POST', 'completion', () => { plant.assign(PF026, 1, B); plant.complete(PF026, 1); }); await complete(); expect(versions()).toEqual(['"1"']); expect(cut().version).toBe(3);
    expect(alert()).toHaveTextContent('un’altra persona è intervenuta'); expect(alert()).toHaveTextContent('È stata completata con MC-SAW-02 e OP-02, non con MC-SAW-01 e OP-01.');
  });
  it('la stessa scelta fatta da un’altra persona è «registrato», senza avviso', async () => {
    await open(); plant.meanwhile('PUT', 'assignment', () => plant.assign(PF026, 1, A)); await assign(A); expect(cut().version).toBe(1); expect(screen.getByRole('status')).toHaveTextContent('CUT è assegnata a MC-SAW-01 e OP-01.'); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('completamento su macchina ferma: rifiuto con le due strade, nulla registrato', async () => {
    plant.assign(PF026, 1, A); await open(); plant.stop(A.machineId); await complete(); expect(alert()).toHaveTextContent('La macchina assegnata è ferma: il completamento non è stato registrato.'); expect(alert()).toHaveTextContent('oppure attendi il ripristino');
    expect(cut()).toMatchObject({ status: 'ASSIGNED', version: 1 }); await assign(B); expect(versions()).toEqual(['"1"', '"1"']); expect(cut().version).toBe(2);
  });
  it('If-Match è solo in assegnazione e completamento: nessuna lettura lo porta', async () => {
    await open(); await assign(A); await complete(); expect(versions()).toEqual(['"0"', '"1"']); expect(plant.calls.filter(call => call.method === 'GET').every(call => !('ifMatch' in call))).toBe(true);
  });
  it.each(['assegnazione', 'completamento'])('S3: il cambiamento visibile prima di Ripeti non fa partire alcun invio (%s)', async kind => {
    if (kind === 'completamento') plant.assign(PF026, 1, A); await open();
    plant.lostBefore(kind === 'completamento' ? 'POST' : 'PUT', 'operations/1'); if (kind === 'completamento') await complete(); else await assign(A);
    plant.assign(PF026, 1, B); const sent = plant.commands().length; click('Ripeti'); await pass();
    expect(plant.commands()).toHaveLength(sent); expect(alert()).toHaveTextContent('La situazione è cambiata'); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument();
    expect(within(item('CUT')).getByText('MC-SAW-02')).toBeInTheDocument(); expect(button('Riassegna CUT')).toBeEnabled();
  });
  it('S4: ripetere la stessa coppia lascia la versione uguale e non avvisa', async () => {
    plant.assign(PF026, 1, A); await open(); await assign(A); expect(cut().version).toBe(1);
    expect(screen.getByRole('status')).toHaveTextContent('nulla è cambiato'); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('risposta persa e intervento altrui: risulta registrato, con l’avviso', async () => {
    await open(); plant.once('PUT', 'assignment', () => { plant.assign(PF026, 1, B); plant.assign(PF026, 1, A); throw new TypeError('rete'); }); await assign(A);
    expect(alert()).toHaveTextContent('Risulta registrato'); expect(alert()).toHaveTextContent('MC-SAW-02 e OP-02 (versione 1)');
  });
  it('se fallisce la rilettura prima di Ripeti non invia; Aggiorna chiarisce l’esito', async () => {
    await open(); plant.lostBefore('PUT', 'assignment'); await assign(A); plant.lostBefore('GET', 'work-plan'); click('Ripeti'); await pass();
    expect(plant.count('PUT')).toBe(1); expect(screen.getByText(/Usa Aggiorna/)).toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Ripeti' })).not.toBeInTheDocument();
    click('Aggiorna'); await pass(); expect(button('Ripeti')).toBeEnabled(); expect(plant.count('PUT')).toBe(1);
    plant.assign(PF026, 1, A); click('Aggiorna'); await pass(); expect(screen.getByRole('status')).toHaveTextContent('Risulta registrato');
  });
});
