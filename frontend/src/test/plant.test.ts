import { describe, expect, it } from 'vitest';
import { PF026, PFD005, Plant, maintenanceData, planning, qualityData, reworkData, specificationData, steps, stoppagesData, type Step } from './plant';
const ids: Record<string, string> = { PF026, PFD005 };
async function follow(plant: Plant, step: Step) {
  const id = step.orderId ?? ids[step.order ?? '']; const order = plant.orders.get(id); const base = `http://localhost:5173/api/production/work-orders/${id}`; const quality = base.replace('production', 'quality');
  const piece = `/pieces/${step.pieceId}`;
  const http = (url: string, method = 'GET', body?: object) => plant.transport(url, { method, ...(step.ifMatch ? { headers: { 'If-Match': step.ifMatch } } : {}), ...(body ? { body: JSON.stringify(body) } : {}) });
  const machine = `http://localhost:5173/api/maintenance/machines/${step.machineId}/stoppages`;
  switch (step.action) {
    case 'assign': return http(`${base}/work-plan/operations/${step.sequence}/assignment`, 'PUT', step.body);
    case 'complete': case 'completeOperation': return http(`${base}/work-plan/operations/${step.sequence}/completion`, 'POST', {});
    case 'getPlan': return http(`${base}/work-plan`);
    case 'inspect': return http(`${quality}${piece}/inspections/${step.inspectionNumber}`, 'PUT', step.body);
    case 'getPiece': return http(`${quality}${piece}`);
    case 'getSpecification': return http(`${quality}/specification`);
    case 'getLot': return http(`${quality}/lot`);
    case 'listLots': return http('http://localhost:5173/api/quality/lots');
    case 'getQuality': return http(`${base}/quality`);
    case 'requestRework': return http(`${base}${piece}/reworks/${step.inspectionNumber}`, 'PUT', {});
    case 'completeRework': return http(`${base}${piece}/reworks/${step.inspectionNumber}/completion`, 'POST', {});
    case 'openLot': plant.openLot(id); return;
    case 'reworkCompleted': order!.pieces.get(Number(step.pieceId!.slice(-3)))!.reworked = true; return;
    case 'outcomeReceived': plant.outcomeReceived(id, step.pieceId!, step.inspectionNumber!, step.outcome!, step.defectCode); return;
    case 'reserveMaterials': if (order) order.reserved = step.expect?.status === 'RESERVED'; return;
    case 'releaseReservation': return plant.release(id);
    case 'listMachines': return http('http://localhost:5173/api/maintenance/machines');
    case 'getHistory': return http(machine);
    case 'recordStoppage': return http(`${machine}/${step.number}`, 'PUT', step.body);
    case 'recordRestoration': return http(`${machine}/${step.number}/restoration`, 'PUT', step.body);
    case 'getMachineStoppages': return http('http://localhost:5173/api/production/machine-stoppages');
    case 'getMachine': case 'getResources': return http('http://localhost:5173/api/production/resources');
    case 'getOperation': return http(`${base}/work-plan`);
    case 'machineStopped': plant.machineStopped(step.machineId!, step.reason!); return;
    case 'machineRestored': plant.machineRestored(step.machineId!); return;
    case 'getWorkOrder': return; // La commessa non fa parte del trasporto simulato.
    default: throw new Error(`Passo non simulato: ${step.action}`);
  }
}
const setup = (data: typeof planning | typeof qualityData, id: string) => { const found = data.scenarios.find(scenario => scenario.id === id)!.setup; return (Array.isArray(found) ? found : []) as Step[]; };
describe('il trasporto simulato segue gli scenari dei contratti', () => {
  it.each([{ data: planning, id: 'pf026-sequence-reassignment-completion', opened: false }, { data: planning, id: 'incompatible-and-stopped-resources', opened: false }, { data: planning, id: 'materials-not-reserved', opened: false },
    { data: planning, id: 'machine-and-operator-conflicts', opened: false }, { data: qualityData, id: 'inspection-before-lot', opened: false }, { data: qualityData, id: 'inspection-idempotency-and-conflicts', opened: true },
    { data: qualityData, id: 'reinspection', opened: true }, { data: reworkData, id: 'rework-decision-and-completion', opened: false }, { data: reworkData, id: 'closable-counts-pieces', opened: false }])('$id', async ({ data, id, opened }) => {
      const plant = new Plant(); for (const step of setup(data, id).filter(item => item.action === 'recordStoppage')) expect((await follow(plant, step))!.status).toBe(step.expect!.http);
      if (opened) plant.openLot(PFD005); if (id === 'materials-not-reserved') plant.order(PF026).reserved = false;
      let checked = 0;
      for (const step of steps(data, id)) {
        if (step.order && !ids[step.order]) continue;
        const response = await follow(plant, step); if (!response || !step.expect) continue;
        const body = await response.json(); const where = `passo ${step.n}`; checked++;
        expect(response.status, where).toBe(step.expect.http);
        for (const field of ['code', 'status', 'version', 'nextSequence', 'materialsReserved', 'closable', 'counts', 'expectedInspectionNumber', 'nextInspectionNumber', 'firstPieceId', 'lastPieceId']) {
          if (field in step.expect && !(field === 'code' && response.status < 400)) expect(body[field], `${where}, ${field}`).toEqual(step.expect[field]);
        }
        if (typeof step.expect.assignments === 'number') expect(body.assignments, where).toHaveLength(step.expect.assignments);
      }
      expect(checked).toBeGreaterThan(3);
    });
});
type Body = Record<string, never>;
/** La risposta ridotta alla forma delle attese del dataset; un'attesa non prevista fa fallire la prova. */
function observed(step: Step, field: string, body: Body, status: number, events: number): unknown {
  const alias = (id: string) => Object.keys(ids).find(key => ids[key] === id); const work = (item: { workOrderId: string; sequence: number } | null) => item && { order: alias(item.workOrderId), sequence: item.sequence };
  const machine = () => (body.machines as { id: string; availability: string; currentAssignment: { workOrderId: string; sequence: number } | null }[]).find(item => item.id === step.machineId)!;
  const operation = () => (body.operations as { sequence: number; status: string; version: number }[]).find(item => item.sequence === step.sequence)!;
  switch (field) {
    case 'http': return status;
    case 'outboxRowsAdded': return events;
    case 'restored': return body.restoration !== null;
    case 'machines': return (body.machines as { machineId: string; status: string; nextStoppageNumber: number | null }[]).map(({ machineId, status: state, nextStoppageNumber }) => ({ machineId, status: state, nextStoppageNumber }));
    case 'stoppages': return (body.stoppages as { number: number; restoration: unknown }[]).map(({ number, restoration }) => ({ number, restored: restoration !== null }));
    case 'machineStoppages': return (body.machineStoppages as { machineId: string; affectedOperation: null | { workOrderId: string; sequence: number; operationVersion: number; operatorId: string; alternativeMachines: { machineId: string }[] } }[])
      .map(({ machineId, affectedOperation: item }) => ({ machineId, affectedOperation: item && { ...work(item), operationVersion: item.operationVersion, operatorId: item.operatorId, alternativeMachines: item.alternativeMachines.map(other => other.machineId) } }));
    case 'availability': return machine().availability;
    case 'currentAssignment': return work(machine().currentAssignment);
    case 'status': case 'version': return step.action === 'getOperation' ? operation()[field] : body[field];
    case 'code': case 'nextStoppageNumber': case 'expectedStoppageNumber': return body[field];
    default: throw new Error(`Attesa non confrontata: ${field}`);
  }
}
describe('specifica della commessa secondo il dataset', () => {
  const unavailable = (plant: Plant) => plant.problem('GET', '/specification', 'DATABASE_UNAVAILABLE', specificationData);
  const situations: Record<string, (plant: Plant) => void> = { 'specification-beside-inspection': () => undefined, 'lot-checked-first': () => undefined,
    'production-stopped': plant => { plant.producer = 'stopped'; }, 'production-database-down': plant => { plant.producer = 'failing'; }, 'token-refused-by-production': plant => { plant.producer = 'failing'; }, 'quality-database-down': unavailable };
  // Limiti di tempo e chiamate in attesa di production-slow sono provati con processi reali.
  it.each(Object.keys(situations))('%s', async id => {
    const plant = new Plant(); if (id !== 'lot-checked-first') { plant.openLot(PF026); plant.openLot(PFD005); } situations[id](plant); let checked = 0;
    for (const step of [...specificationData.scenarios, ...specificationData.faultScenarios].find(scenario => scenario.id === id)!.steps) {
      if (step.action === 'health') continue; if (step.action === 'startService') { plant.producer = 'up'; continue; }
      const before = plant.specificationsAsked; const response = await follow(plant, step); if (!response) continue;
      const body = await response.json() as Record<string, unknown>; const { http, code, body: example, productionCalls } = step.expect as { http: number; code?: string; body?: string; productionCalls?: number }; const where = `passo ${step.n}`;
      expect(response.status, where).toBe(http); if (code) expect(body.code, where).toBe(code); if (example) expect(body, where).toEqual(specificationData.examples[example]);
      if (productionCalls !== undefined) expect(plant.specificationsAsked - before, where).toBe(productionCalls); checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
  it('di tutti gli scenari resta fuori soltanto production-slow', () => expect([...specificationData.scenarios, ...specificationData.faultScenarios].map(({ id }) => id).filter(id => !(id in situations))).toEqual(['production-slow']));
});
describe('fermi, macchine ferme e controllo di versione secondo i dataset', () => {
  it.each([...maintenanceData.scenarios.map(({ id }) => ({ data: maintenanceData, id })), ...stoppagesData.scenarios.map(({ id }) => ({ data: stoppagesData, id }))])('$id', async ({ data, id }) => {
    const plant = new Plant(); plant.delivery = false; let checked = 0;
    for (const step of steps(data, id)) {
      const before = plant.inTransit; const response = await follow(plant, step); if (!response) continue;
      const body = await response.json() as Body;
      for (const [field, expected] of Object.entries(step.expect!)) { expect(observed(step, field, body, response.status, plant.inTransit - before), `passo ${step.n}, ${field}`).toEqual(expected); checked++; }
    }
    expect(checked).toBeGreaterThan(15);
  });
  it('gli otto scenari ci sono tutti', () => expect([maintenanceData.scenarios.length, stoppagesData.scenarios.length]).toEqual([4, 4]));
  it('registrazione e ricezione sono distinte: Produzione non sa nulla finché l’evento viaggia', () => {
    const plant = new Plant(); plant.delivery = false; const known = () => plant.machineStoppages().machineStoppages.map(item => item.machineId);
    expect(plant.stop('MC-CNC-02').status).toBe(201); expect(known()).toEqual([]); plant.deliver(); expect(known()).toEqual(['MC-CNC-02']);
    expect(plant.restore('MC-CNC-02').status).toBe(201); expect(known()).toEqual(['MC-CNC-02']); plant.deliver(); expect(known()).toEqual([]);
  });
});
