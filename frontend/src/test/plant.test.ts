import { describe, expect, it } from 'vitest';
import { PF026, PFD005, Plant, planning, qualityData, reworkData, steps, type Step } from './plant';
const ids: Record<string, string> = { PF026, PFD005 };
async function follow(plant: Plant, step: Step) {
  const id = ids[step.order ?? '']; const order = plant.orders.get(id); const base = `http://localhost:5173/api/production/work-orders/${id}`; const quality = base.replace('production', 'quality');
  const piece = `/pieces/${step.pieceId}`;
  const http = (url: string, method = 'GET', body?: object) => plant.transport(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  switch (step.action) {
    case 'assign': return http(`${base}/work-plan/operations/${step.sequence}/assignment`, 'PUT', step.body);
    case 'complete': return http(`${base}/work-plan/operations/${step.sequence}/completion`, 'POST', {});
    case 'getPlan': return http(`${base}/work-plan`);
    case 'inspect': return http(`${quality}${piece}/inspections/${step.inspectionNumber}`, 'PUT', step.body);
    case 'getPiece': return http(`${quality}${piece}`);
    case 'getLot': return http(`${quality}/lot`);
    case 'listLots': return http('http://localhost:5173/api/quality/lots');
    case 'getQuality': return http(`${base}/quality`);
    case 'requestRework': return http(`${base}${piece}/reworks/${step.inspectionNumber}`, 'PUT', {});
    case 'completeRework': return http(`${base}${piece}/reworks/${step.inspectionNumber}/completion`, 'POST', {});
    case 'openLot': plant.openLot(id); return;
    case 'reworkCompleted': order!.pieces.get(Number(step.pieceId!.slice(-3)))!.reworked = true; return;
    case 'outcomeReceived': plant.outcomeReceived(id, step.pieceId!, step.inspectionNumber!, step.outcome!, step.defectCode); return;
    case 'reserveMaterials': if (order) order.reserved = step.expect?.status === 'RESERVED'; return;
    case 'releaseReservation': order!.reserved = false; return;
  }
}
describe('il trasporto simulato segue gli scenari dei contratti', () => {
  it.each([{ data: planning, id: 'pf026-sequence-reassignment-completion', opened: false }, { data: planning, id: 'incompatible-and-stopped-resources', opened: false }, { data: planning, id: 'materials-not-reserved', opened: false },
    { data: planning, id: 'machine-and-operator-conflicts', opened: false }, { data: qualityData, id: 'inspection-before-lot', opened: false }, { data: qualityData, id: 'inspection-idempotency-and-conflicts', opened: true },
    { data: qualityData, id: 'reinspection', opened: true }, { data: reworkData, id: 'rework-decision-and-completion', opened: false }, { data: reworkData, id: 'closable-counts-pieces', opened: false }])('$id', async ({ data, id, opened }) => {
      const plant = new Plant(); if (opened) plant.openLot(PFD005); if (id === 'materials-not-reserved') plant.order(PF026).reserved = false;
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
