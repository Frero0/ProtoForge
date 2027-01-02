import planningSource from '../../../contracts/work-planning/work-planning-demo-data.json?raw';
import qualitySource from '../../../contracts/quality/quality-inspections-demo-data.json?raw';
import reworkSource from '../../../contracts/rework/rework-demo-data.json?raw';
import maintenanceSource from '../../../contracts/maintenance/maintenance-demo-data.json?raw';
import stoppagesSource from '../../../contracts/machine-stoppages/machine-stoppages-demo-data.json?raw';
import specificationSource from '../../../contracts/work-order-specification/work-order-specification-demo-data.json?raw';
import type { Stoppage } from '../maintenance/model';
import type { Machine, Operator, Pair, WorkOperation } from '../workPlanning/model';
type Example = Record<string, unknown>;
interface Counterexample { id: string; schema?: string; value: unknown }
export interface Step { n: number; action: string; order?: string; orderId?: string; sequence?: number; pieceId?: string; inspectionNumber?: number; outcome?: string;
  machineId?: string; number?: number; reason?: string; ifMatch?: string; defectCode?: string; body?: Example; expect?: Example & { http?: number; code?: string; status?: string; version?: number } }
export interface Dataset { examples: Example & { problems: Record<string, { status: number; code: string }> }; scenarios: { id: string; setup?: unknown; steps: Step[] }[];
  validationCounterexamples: Counterexample[]; semanticCounterexamples: Counterexample[] }
// Fonti uniche nei contratti: nessuna copia nel frontend.
export const planning = JSON.parse(planningSource) as Dataset & { machines: Machine[]; operators: Operator[];
  pieceIdentityExamples: { workOrderCode: string; quantity: number; first: string; last: string }[] };
export const qualityData = JSON.parse(qualitySource) as Dataset;
export const reworkData = JSON.parse(reworkSource) as Dataset;
export const maintenanceData = JSON.parse(maintenanceSource) as Dataset;
export const stoppagesData = JSON.parse(stoppagesSource) as Dataset;
export const specificationData = JSON.parse(specificationSource) as Dataset & { faultScenarios: Dataset['scenarios'] };
export const steps = (data: Dataset, id: string) => data.scenarios.find(scenario => scenario.id === id)!.steps;
export const PF026 = planning.examples.pf026OrderId as string;
export const PFD005 = planning.examples.pfDemo005OrderId as string;

interface Inspection { inspectionNumber: number; inspectionId: string; outcome: string; defectCode?: string; notes?: string; inspectedAt: string }
interface Rework { reworkId: string; inspectionNumber: number; status: string; requestedAt: string; completedAt?: string }
interface Order { id: string; code: string; quantity: number; reserved: boolean; operations: WorkOperation[]; openedAt?: string;
  pieces: Map<number, { inspections: Inspection[]; reworked: boolean }>; outcomes: Map<number, { last: Inspection; reworks: Rework[] }> }
/** `ifMatch` compare solo se l'intestazione è stata inviata. */
export interface Call { method: string; path: string; body: unknown; ifMatch?: string }
type Rule = { method: string; fragment: string; act: (call: Call, handle: () => Response, signal?: AbortSignal | null) => Response | Promise<Response> };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status,
  headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' } });
// Regole dei contratti riscritte qui: il trasporto non deve ereditare un errore del codice in prova.
const versionHeader = /^"(0|[1-9][0-9]{0,18})"$/;
const machineIdForm = /^[A-Z0-9][A-Z0-9-]{0,31}$/;
const storable = (value: unknown) => typeof value === 'string' && [...value].length >= 1 && [...value].length <= 500 && /[^ \t\r\n]/.test(value)
  && [...value].every(character => { const point = character.codePointAt(0)!; return point !== 0 && (point < 0xd800 || point > 0xdfff); });
const onlyFields = (body: Example, fields: string[]) => Object.keys(body).length === fields.length && fields.every(field => field in body);
/**
 * Trasporto simulato che applica le regole dei sei contratti; i test lo confrontano con gli scenari dei dataset.
 * Con `delivery` falsa gli eventi fra i servizi restano in viaggio fino a `deliver()`.
 */
export class Plant {
  readonly orders = new Map<string, Order>(); readonly calls: Call[] = [];
  /** Produzione vista da Qualità quando chiede la specifica: accesa, spenta oppure con un errore proprio. */
  producer: 'up' | 'stopped' | 'failing' = 'up';
  /** Richieste di specifica arrivate da Qualità a Produzione. */
  specificationsAsked = 0;
  delivery = true; private travelling: (() => void)[] = []; private rules: Rule[] = []; private tick = 0;
  /** Schede di Manutenzione e, separata, la copia di Produzione: cambia solo quando arriva l'evento. */
  private readonly stoppages = new Map<string, Stoppage[]>(); private readonly stopped = new Map<string, { reason: string; stoppedAt: string }>();
  constructor() {
    this.add(PF026, 'PF-026', 20, ['CUT', 'DRILL']); this.add(PFD005, 'PF-DEMO-005', 5, ['MILL']);
  }
  add(id: string, code: string, quantity: number, operations: string[]) {
    this.orders.set(id, { id, code, quantity, reserved: true, pieces: new Map(), outcomes: new Map(), operations: operations.map((name, index) =>
      ({ sequence: index + 1, code: name, description: `Lavorazione ${name}`, status: 'UNASSIGNED', version: 0, assignments: [] })) });
  }
  order(id: string) { return this.orders.get(id)!; }
  private uuid() { return `00000000-0000-4000-8000-${String(++this.tick).padStart(12, '0')}`; }
  private now() { return new Date(Date.UTC(2026, 11, 22, 8, 0, ++this.tick)).toISOString().replace('.000Z', 'Z'); }
  private event(action: () => void) { if (this.delivery) action(); else this.travelling.push(action); }
  /** Eventi registrati e non ancora arrivati. */
  get inTransit() { return this.travelling.length; }
  deliver() { this.travelling.splice(0).forEach(action => action()); }
  pieceId(order: Order, n: number) { return `${order.code}-P${String(n).padStart(Math.max(3, String(order.quantity).length), '0')}`; }
  private pieceNumber(order: Order, id: string) { const n = Number(id.slice(id.lastIndexOf('-P') + 2)); return n >= 1 && n <= order.quantity && this.pieceId(order, n) === id ? n : undefined; }

  /** Una sola volta, sulla prossima chiamata corrispondente. */
  once(method: string, fragment: string, act: Rule['act']) { this.rules.push({ method, fragment, act }); }
  lostBefore(method: string, fragment: string) { this.once(method, fragment, () => { throw new TypeError('rete'); }); }
  lostAfter(method: string, fragment: string) { this.once(method, fragment, (_call, handle) => { handle(); throw new TypeError('rete'); }); }
  respond(method: string, fragment: string, response: () => Response) { this.once(method, fragment, response); }
  problem(method: string, fragment: string, code: string, data: Dataset) { this.respond(method, fragment, () => json(data.examples.problems[code], data.examples.problems[code].status)); }
  /** Nessuna risposta: la chiamata termina solo quando il client la annulla. */
  silent(method: string, fragment: string) {
    this.once(method, fragment, (_call, _handle, signal) => new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason));
    }));
  }
  /** L'altra persona agisce subito prima che il servizio riceva la chiamata. */
  meanwhile(method: string, fragment: string, action: () => void) { this.once(method, fragment, (_call, handle) => { action(); return handle(); }); }
  slow(method: string, fragment: string) {
    let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
    this.once(method, fragment, async (_call, handle) => { const response = handle(); await gate; return response; }); return release;
  }
  count(method: string, fragment = '') { return this.calls.filter(call => call.method === method && call.path.includes(fragment)).length; }
  commands() { return this.calls.filter(call => call.method !== 'GET'); }
  transport = async (url: string | URL | Request, options?: RequestInit): Promise<Response> => {
    const ifMatch = new Headers(options?.headers).get('If-Match');
    const call: Call = { method: options?.method ?? 'GET', path: new URL(String(url)).pathname, body: options?.body ? JSON.parse(String(options.body)) : undefined,
      ...(ifMatch === null ? {} : { ifMatch }) };
    this.calls.push(call);
    const index = this.rules.findIndex(rule => rule.method === call.method && call.path.includes(rule.fragment));
    const handle = () => this.handle(call);
    return index < 0 ? handle() : this.rules.splice(index, 1)[0].act(call, handle, options?.signal);
  };
  private refuse(code: string, data: Dataset, extra: object = {}) { return json({ ...data.examples.problems[code], ...extra }, data.examples.problems[code].status); }
  private handle({ method, path, body, ifMatch }: Call): Response {
    if (path.startsWith('/api/maintenance/')) return this.maintenance(method, path, body as Example);
    if (path === '/api/production/resources') return json(this.resources());
    if (path === '/api/production/machine-stoppages') return json(this.machineStoppages());
    if (path === '/api/quality/lots') return json(this.lots());
    const [, service, orderId, rest] = /^\/api\/(production|quality)\/work-orders\/([^/]+)\/(.+)$/.exec(path) ?? [];
    const order = this.orders.get(orderId);
    if (service === 'quality' && rest === 'specification') return this.specification(orderId, order);
    if (service === 'quality') return this.quality(order, method, rest, body as Example);
    // La forma dell'intestazione si controlla con corpo e parametri, prima di cercare la commessa.
    if (ifMatch !== undefined && !versionHeader.test(ifMatch)) return this.refuse('VALIDATION_ERROR', planning);
    if (!order) return this.refuse('ORDER_NOT_FOUND', planning);
    const operation = /^work-plan\/operations\/(\d+)\/(assignment|completion)$/.exec(rest);
    if (operation) return operation[2] === 'assignment' ? this.assign(orderId, Number(operation[1]), body as Pair, ifMatch) : this.complete(orderId, Number(operation[1]), ifMatch);
    if (rest === 'work-plan') return json(this.plan(order));
    if (rest === 'quality') return json(this.outcomes(order));
    const rework = /^pieces\/([^/]+)\/reworks\/(\d+)(\/completion)?$/.exec(rest);
    if (rework) return rework[3] ? this.completeRework(orderId, rework[1], Number(rework[2])) : this.decide(orderId, rework[1], Number(rework[2]));
    throw new Error(`Percorso non simulato: ${path}`);
  }
  plan(order: Order) {
    return { workOrderId: order.id, workOrderCode: order.code, quantity: order.quantity, materialsReserved: order.reserved,
      nextSequence: order.operations.find(item => item.status !== 'COMPLETED')?.sequence ?? null, operations: order.operations };
  }
  private holder(kind: keyof Pair, id: string) {
    for (const order of this.orders.values()) for (const item of order.operations) {
      if (item.status === 'ASSIGNED' && item.assignments.at(-1)![kind] === id) return { workOrderId: order.id, workOrderCode: order.code, sequence: item.sequence };
    }
    return null;
  }
  resources() {
    // Tutte disponibili finché non arriva un fermo.
    const examples = planning.examples.resourcesInitial as { machines: Machine[]; operators: Operator[] };
    return { machines: examples.machines.map(item => ({ ...item, availability: this.stopped.has(item.id) ? 'STOPPED' as const : 'AVAILABLE' as const, currentAssignment: this.holder('machineId', item.id) })),
      operators: examples.operators.map(item => ({ ...item, currentAssignment: this.holder('operatorId', item.id) })) };
  }
  /** 412 dopo le ripetizioni riconosciute e prima di ogni altro controllo sullo stato. */
  private changed(operation: WorkOperation, ifMatch?: string) { return ifMatch !== undefined && ifMatch !== `"${operation.version}"`; }
  assign(orderId: string, sequence: number, pair: Pair, ifMatch?: string): Response {
    const order = this.order(orderId); const operation = order.operations.find(item => item.sequence === sequence); const refuse = (code: string) => this.refuse(code, planning);
    if (!operation) return refuse('OPERATION_NOT_FOUND');
    if (operation.status === 'COMPLETED') return refuse('OPERATION_ALREADY_COMPLETED');
    const last = operation.assignments.at(-1);
    if (last?.machineId === pair.machineId && last.operatorId === pair.operatorId) return json(operation);
    if (this.changed(operation, ifMatch)) return refuse('OPERATION_CHANGED');
    if (!order.reserved) return refuse('MATERIALS_NOT_RESERVED');
    if (this.plan(order).nextSequence !== sequence) return refuse('OPERATION_OUT_OF_SEQUENCE');
    const { machines, operators } = this.resources();
    const machine = machines.find(item => item.id === pair.machineId); const operator = operators.find(item => item.id === pair.operatorId);
    if (!machine) return refuse('MACHINE_NOT_FOUND'); if (!operator) return refuse('OPERATOR_NOT_FOUND');
    if (!machine.operationCodes.includes(operation.code)) return refuse('MACHINE_INCOMPATIBLE');
    if (!operator.qualifiedCodes.includes(operation.code)) return refuse('OPERATOR_NOT_QUALIFIED');
    if (machine.availability === 'STOPPED') return refuse('MACHINE_STOPPED');
    const elsewhere = (busy: { workOrderId: string; sequence: number } | null) => busy && !(busy.workOrderId === orderId && busy.sequence === sequence);
    if (elsewhere(machine.currentAssignment)) return refuse('MACHINE_BUSY'); if (elsewhere(operator.currentAssignment)) return refuse('OPERATOR_BUSY');
    const version = operation.version + 1;
    return json(this.replace(order, { ...operation, status: 'ASSIGNED', version, assignments: [...operation.assignments,
      { machineId: pair.machineId, operatorId: pair.operatorId, assignedAt: this.now(), operationVersion: version }] }));
  }
  complete(orderId: string, sequence: number, ifMatch?: string): Response {
    const order = this.order(orderId); const operation = order.operations.find(item => item.sequence === sequence);
    if (!operation) return this.refuse('OPERATION_NOT_FOUND', planning);
    if (operation.status === 'COMPLETED') return json(operation);
    if (this.changed(operation, ifMatch)) return this.refuse('OPERATION_CHANGED', planning);
    if (operation.status === 'UNASSIGNED') return this.refuse('OPERATION_NOT_ASSIGNED', planning);
    const { machineId, operatorId } = operation.assignments.at(-1)!; if (this.stopped.has(machineId)) return this.refuse('MACHINE_STOPPED', planning);
    const version = operation.version + 1;
    const done = this.replace(order, { ...operation, status: 'COMPLETED', version, completion: { completionId: this.uuid(), completedAt: this.now(), operationVersion: version, machineId, operatorId } });
    if (this.plan(order).nextSequence === null) this.event(() => { order.openedAt = this.now(); });
    return json(done);
  }
  private replace(order: Order, operation: WorkOperation) { order.operations = order.operations.map(item => item.sequence === operation.sequence ? operation : item); return operation; }
  /** La riserva resta impegnata dalla prima assegnazione in poi. */
  release(orderId: string): Response {
    const order = this.order(orderId);
    if (order.operations.some(item => item.status !== 'UNASSIGNED')) return json({ type: 'about:blank', title: 'Riserva impegnata', status: 409, code: 'RESERVATION_IN_USE' }, 409);
    order.reserved = false; return json({ status: 'RELEASED' });
  }
  /** Macchine ferme note a Produzione, dalla più vecchia; le alternative sono compatibili, disponibili e libere. */
  machineStoppages() {
    const { machines } = this.resources(); const named = (machine: Machine) => ({ machineId: machine.id, machineName: machine.name });
    return { machineStoppages: machines.filter(machine => this.stopped.has(machine.id)).map(machine => {
      const { reason, stoppedAt } = this.stopped.get(machine.id)!; const held = machine.currentAssignment;
      if (!held) return { ...named(machine), reason, stoppedAt, affectedOperation: null };
      const operation = this.order(held.workOrderId).operations.find(item => item.sequence === held.sequence)!;
      return { ...named(machine), reason, stoppedAt, affectedOperation: { ...held, operationCode: operation.code, operationVersion: operation.version, operatorId: operation.assignments.at(-1)!.operatorId,
        alternativeMachines: machines.filter(item => item.operationCodes.includes(operation.code) && item.availability === 'AVAILABLE' && !item.currentAssignment).map(named) } };
    }).sort((a, b) => a.stoppedAt.localeCompare(b.stoppedAt) || a.machineId.localeCompare(b.machineId)) };
  }
  /** Arrivo dei due eventi di Manutenzione in Produzione. */
  machineStopped(machineId: string, reason: string, stoppedAt = this.now()) { this.stopped.set(machineId, { reason, stoppedAt }); }
  machineRestored(machineId: string) { this.stopped.delete(machineId); }

  private known(machineId: string) { return planning.machines.find(machine => machine.id === machineId); }
  private records(machineId: string) { return this.stoppages.get(machineId) ?? []; }
  private openStoppage(machineId: string) { return this.records(machineId).find(item => !item.restoration) ?? null; }
  history(machineId: string) {
    const stoppages = this.records(machineId); const open = this.openStoppage(machineId);
    return { machineId, machineName: this.known(machineId)!.name, status: open ? 'STOPPED' : 'AVAILABLE', nextStoppageNumber: open ? null : stoppages.length + 1, stoppages };
  }
  machines() {
    return { machines: planning.machines.map(({ id }) => { const { machineId, machineName, status, nextStoppageNumber } = this.history(id); return { machineId, machineName, status, openStoppage: this.openStoppage(id), nextStoppageNumber }; }) };
  }
  private maintenance(method: string, path: string, body: Example): Response {
    const refuse = (code: string) => this.refuse(code, maintenanceData);
    if (path === '/api/maintenance/machines') return json(this.machines());
    const [, machineId, number, restoration] = /^\/api\/maintenance\/machines\/([^/]+)\/stoppages(?:\/(\d+)(\/restoration)?)?$/.exec(path)!;
    const valid = machineIdForm.test(machineId) && (method === 'GET' || (Number(number) >= 1 && Number(number) <= 2147483647 && (restoration ? onlyFields(body, ['workPerformed']) && storable(body.workPerformed)
      : onlyFields(body, ['reason', 'description']) && ['BREAKDOWN', 'PLANNED_MAINTENANCE', 'OTHER'].includes(String(body.reason)) && storable(body.description))));
    if (!valid) return refuse('VALIDATION_ERROR');
    if (!this.known(machineId)) return refuse('MACHINE_NOT_FOUND');
    if (method === 'GET') return json(this.history(machineId));
    return restoration ? this.restore(machineId, body, Number(number)) : this.stop(machineId, body, Number(number));
  }
  /** Registra un fermo come la PUT; senza numero usa il prossimo. */
  stop(machineId: string, body = maintenanceData.examples.stoppageCommand as Example, number = this.records(machineId).length + 1): Response {
    const refuse = (code: string, extra?: object) => this.refuse(code, maintenanceData, extra); const records = this.records(machineId); const saved = records[number - 1];
    if (saved) return saved.reason === body.reason && saved.description === body.description ? json(saved) : refuse('STOPPAGE_CONFLICT');
    if (this.openStoppage(machineId)) return refuse('MACHINE_ALREADY_STOPPED');
    if (number !== records.length + 1) return refuse('STOPPAGE_NUMBER_UNEXPECTED', { expectedStoppageNumber: records.length + 1 });
    const stoppage = { machineId, number, stoppageId: this.uuid(), ...body as { reason: Stoppage['reason']; description: string }, stoppedAt: this.now(), restoration: null };
    this.stoppages.set(machineId, [...records, stoppage]); this.event(() => this.machineStopped(machineId, stoppage.reason, stoppage.stoppedAt));
    return json(stoppage, 201);
  }
  restore(machineId: string, body = maintenanceData.examples.restorationCommand as Example, number = this.records(machineId).length): Response {
    const refuse = (code: string, extra?: object) => this.refuse(code, maintenanceData, extra); const records = this.records(machineId); const saved = records[number - 1]; const open = this.openStoppage(machineId);
    if (saved?.restoration) return saved.restoration.workPerformed === body.workPerformed ? json(saved) : refuse('RESTORATION_CONFLICT');
    if (!open) return refuse('MACHINE_NOT_STOPPED');
    if (number !== open.number) return refuse('STOPPAGE_NUMBER_UNEXPECTED', { expectedStoppageNumber: open.number });
    const restored = { ...open, restoration: { workPerformed: String(body.workPerformed), restoredAt: this.now() } };
    this.stoppages.set(machineId, records.map(item => item === open ? restored : item)); this.event(() => this.machineRestored(machineId));
    return json(restored, 201);
  }
  /** Porta la commessa al lotto aperto senza passare dalle pagine. */
  openLot(orderId: string) { const order = this.order(orderId);
    for (const operation of order.operations) { operation.status = 'COMPLETED'; operation.version = 2;
      const pair = { machineId: 'MC-CNC-01', operatorId: 'OP-05' };
      operation.assignments = [{ ...pair, assignedAt: this.now(), operationVersion: 1 }]; operation.completion = { ...pair, completionId: this.uuid(), completedAt: this.now(), operationVersion: 2 }; }
    order.openedAt = this.now(); }

  private pieceStatus(piece?: { inspections: Inspection[]; reworked: boolean }) {
    if (!piece) return 'AWAITING_INSPECTION'; if (piece.inspections.at(-1)!.outcome === 'ACCEPTED') return 'ACCEPTED';
    return piece.reworked ? 'AWAITING_REINSPECTION' : 'REJECTED';
  }
  piece(order: Order, n: number) {
    const piece = order.pieces.get(n); const status = this.pieceStatus(piece); const inspections = piece?.inspections ?? [];
    return { pieceId: this.pieceId(order, n), workOrderId: order.id, status, inspections,
      nextInspectionNumber: status.startsWith('AWAITING') ? inspections.length + 1 : null };
  }
  private counts(order: Order) {
    const statuses = [...order.pieces.values()].map(piece => this.pieceStatus(piece)); const count = (status: string) => statuses.filter(item => item === status).length;
    return { awaitingInspection: order.quantity - statuses.length, accepted: count('ACCEPTED'), rejected: count('REJECTED'), awaitingReinspection: count('AWAITING_REINSPECTION') };
  }
  lot(order: Order) {
    return { workOrderId: order.id, workOrderCode: order.code, quantity: order.quantity, openedAt: order.openedAt, firstPieceId: this.pieceId(order, 1),
      lastPieceId: this.pieceId(order, order.quantity), counts: this.counts(order), pieces: [...order.pieces].sort(([a], [b]) => a - b)
        .map(([n, piece]) => ({ pieceId: this.pieceId(order, n), status: this.pieceStatus(piece), inspectionCount: piece.inspections.length })) };
  }
  lots() {
    return { lots: [...this.orders.values()].filter(order => order.openedAt).map(order => ({ workOrderId: order.id, workOrderCode: order.code, quantity: order.quantity,
      openedAt: order.openedAt!, counts: this.counts(order), lotUrl: `/api/quality/work-orders/${order.id}/lot` }))
      .filter(lot => lot.counts.awaitingInspection > 0 || lot.counts.awaitingReinspection > 0).sort((a, b) => a.openedAt.localeCompare(b.openedAt)) };
  }
  /** Specifica con cui è stata creata la commessa; quelle aggiunte dai test usano i dati di PF-026. */
  private specification(orderId: string, order: Order | undefined): Response {
    const refuse = (code: string) => this.refuse(code, specificationData);
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(orderId)) return refuse('VALIDATION_ERROR');
    if (!order?.openedAt) return refuse('LOT_NOT_FOUND');
    if (this.producer !== 'stopped') this.specificationsAsked++;
    if (this.producer !== 'up') return refuse('SPECIFICATION_UNAVAILABLE');
    return json({ ...specificationData.examples[order.id === PFD005 ? 'pfDemo005' : 'pf026'] as Example, workOrderId: order.id });
  }
  private quality(order: Order | undefined, method: string, rest: string, body: Example): Response {
    const refuse = (code: string, extra?: object) => this.refuse(code, qualityData, extra);
    if (!order?.openedAt) return refuse(method === 'GET' ? 'LOT_NOT_FOUND' : 'LOT_NOT_OPEN');
    if (rest === 'lot') return json(this.lot(order));
    const [, pieceId, inspection] = /^pieces\/([^/]+)(?:\/inspections\/(\d+))?$/.exec(rest)!; const n = this.pieceNumber(order, pieceId);
    if (n === undefined) return refuse('PIECE_NOT_FOUND');
    return inspection ? this.inspect(order.id, pieceId, Number(inspection), body) : json(this.piece(order, n));
  }
  inspect(orderId: string, pieceId: string, inspectionNumber: number, body: Example): Response {
    const refuse = (code: string, extra?: object) => this.refuse(code, qualityData, extra); const order = this.order(orderId);
    if (!order.openedAt) return refuse('LOT_NOT_OPEN');
    const n = this.pieceNumber(order, pieceId); if (n === undefined) return refuse('PIECE_NOT_FOUND');
    const now = this.piece(order, n); const found = now.inspections[inspectionNumber - 1];
    if (found) return ['outcome', 'defectCode', 'notes'].every(field => found[field as 'notes'] === body[field]) ? json(now) : refuse('INSPECTION_CONFLICT');
    if (now.status === 'ACCEPTED') return refuse('PIECE_ALREADY_ACCEPTED'); if (now.status === 'REJECTED') return refuse('REWORK_NOT_COMPLETED');
    if (now.nextInspectionNumber !== inspectionNumber) return refuse('INSPECTION_NUMBER_UNEXPECTED', { expectedInspectionNumber: now.nextInspectionNumber });
    const inspection: Inspection = { inspectionNumber, inspectionId: this.uuid(), ...body as { outcome: string }, inspectedAt: this.now() };
    order.pieces.set(n, { inspections: [...now.inspections, inspection], reworked: false });
    this.event(() => this.receive(order, n, inspection));
    return json(this.piece(order, n), 201);
  }
  receive(order: Order, n: number, last: Inspection) { order.outcomes.set(n, { last, reworks: order.outcomes.get(n)?.reworks ?? [] }); }
  /** Esito arrivato in Produzione senza passare da Qualità, come nei passi outcomeReceived. */
  outcomeReceived(orderId: string, pieceId: string, inspectionNumber: number, outcome: string, defectCode?: string) {
    const order = this.order(orderId);
    this.receive(order, this.pieceNumber(order, pieceId)!, { inspectionNumber, inspectionId: this.uuid(), outcome, ...(defectCode ? { defectCode } : {}), inspectedAt: this.now() });
  }
  outcome(order: Order, n: number) {
    const { last, reworks } = order.outcomes.get(n)!; const rework = reworks.find(item => item.inspectionNumber === last.inspectionNumber);
    return { pieceId: this.pieceId(order, n), inspectionNumber: last.inspectionNumber, outcome: last.outcome, ...(last.defectCode ? { defectCode: last.defectCode } : {}), inspectedAt: last.inspectedAt, reworks,
      status: last.outcome === 'ACCEPTED' ? 'ACCEPTED' : !rework ? 'REJECTED' : rework.status === 'REQUESTED' ? 'IN_REWORK' : 'AWAITING_REINSPECTION' };
  }
  outcomes(order: Order) {
    const pieces = [...order.outcomes.keys()].sort((a, b) => a - b).map(n => this.outcome(order, n)); const count = (status: string) => pieces.filter(piece => piece.status === status).length;
    return { workOrderId: order.id, workOrderCode: order.code, quantity: order.quantity, closable: count('ACCEPTED') === order.quantity, pieces,
      counts: { awaitingOutcome: order.quantity - pieces.length, accepted: count('ACCEPTED'), rejected: count('REJECTED'), inRework: count('IN_REWORK'), awaitingReinspection: count('AWAITING_REINSPECTION') } };
  }
  decide(orderId: string, pieceId: string, inspectionNumber: number): Response {
    const order = this.order(orderId); const n = this.pieceNumber(order, pieceId); const refuse = (code: string) => this.refuse(code, reworkData);
    if (n === undefined) return refuse('PIECE_NOT_FOUND');
    const known = order.outcomes.get(n);
    if (known?.reworks.some(item => item.inspectionNumber === inspectionNumber)) return json(this.outcome(order, n));
    if (!known || inspectionNumber > known.last.inspectionNumber) return refuse('OUTCOME_NOT_AVAILABLE');
    if (known.last.outcome === 'ACCEPTED') return refuse('PIECE_NOT_REJECTED');
    known.reworks = [...known.reworks, { reworkId: this.uuid(), inspectionNumber, status: 'REQUESTED', requestedAt: this.now() }];
    return json(this.outcome(order, n), 201);
  }
  completeRework(orderId: string, pieceId: string, inspectionNumber: number): Response {
    const order = this.order(orderId); const n = this.pieceNumber(order, pieceId);
    if (n === undefined) return this.refuse('PIECE_NOT_FOUND', reworkData);
    const known = order.outcomes.get(n); const rework = known?.reworks.find(item => item.inspectionNumber === inspectionNumber);
    if (!known || !rework) return this.refuse('REWORK_NOT_REQUESTED', reworkData);
    if (rework.status === 'REQUESTED') {
      known.reworks = known.reworks.map(item => item === rework ? { ...item, status: 'COMPLETED', completedAt: this.now() } : item);
      this.event(() => { const piece = order.pieces.get(n); if (piece) order.pieces.set(n, { ...piece, reworked: true }); });
    }
    return json(this.outcome(order, n));
  }
}
