import { describe, expect, it } from 'vitest';
import { PF026, PFD005, Plant, reworkData } from '../test/plant';
import { byUrgency, isPieceOutcome, isWorkOrderQuality, withOutcome, type PieceOutcome, type WorkOrderQuality } from './model';
const example = <T,>(name: string) => structuredClone(reworkData.examples[name]) as T;
const orderOf = (value: unknown) => (value as { workOrderId?: string }).workOrderId ?? PF026;
describe('risposte di esiti e rilavorazione', () => {
  it.each(['pieceAccepted', 'pieceInRework', 'pieceRejected', 'pieceReworked'])('accetta %s', name => expect(isPieceOutcome(example(name))).toBe(true));
  it.each(['qualityClosable', 'qualityNoOutcome', 'qualityWithRejection'])('accetta %s, solo per la sua commessa', name => {
    const value = example<WorkOrderQuality>(name); expect(isWorkOrderQuality(value, value.workOrderId)).toBe(true); expect(isWorkOrderQuality(value, '00000000-0000-0000-0000-000000000001')).toBe(false);
  });
  it.each([...reworkData.validationCounterexamples, ...reworkData.semanticCounterexamples].filter(item => ['PieceOutcome', 'WorkOrderQuality'].includes(item.schema!)))('rifiuta $id', ({ schema, value }) =>
    expect(schema === 'PieceOutcome' ? isPieceOutcome(value) : isWorkOrderQuality(value, orderOf(value))).toBe(false));
  it('rifiuta pezzi fuori intervallo o in disordine e un respinto già in rilavorazione', () => {
    const quality = example<WorkOrderQuality>('qualityClosable'); const id = quality.workOrderId; expect(isWorkOrderQuality({ ...quality, pieces: [...quality.pieces].reverse() }, id)).toBe(quality.pieces.length < 2);
    const last = quality.pieces.at(-1)!; expect(isWorkOrderQuality({ ...quality, pieces: [...quality.pieces.slice(0, -1), { ...last, pieceId: `${quality.workOrderCode}-P999` }] }, id)).toBe(false);
    expect(isPieceOutcome({ ...example<PieceOutcome>('pieceInRework'), status: 'REJECTED' })).toBe(false);
  });
  it('mostra il codice del difetto senza interpretarlo: un codice nuovo è valido, una forma errata no', () => {
    const piece = example<PieceOutcome>('pieceRejected'); expect(isPieceOutcome({ ...piece, defectCode: 'NEW_DEFECT_2' })).toBe(true); expect(isPieceOutcome({ ...piece, defectCode: 'minuscolo' })).toBe(false);
  });
  it('mette i respinti per primi e aggiorna i conteggi senza dedurre closable', () => {
    const plant = new Plant(); const order = plant.order(PFD005); for (const n of [1, 2, 3]) plant.outcomeReceived(PFD005, `PF-DEMO-005-P00${n}`, 1, n === 3 ? 'REJECTED' : 'ACCEPTED', n === 3 ? 'OTHER' : undefined);
    const quality = plant.outcomes(order) as WorkOrderQuality; expect(byUrgency(quality.pieces).map(piece => piece.pieceId.slice(-1))).toEqual(['3', '1', '2']);
    plant.decide(PFD005, 'PF-DEMO-005-P003', 1); const next = withOutcome(quality, plant.outcome(order, 3) as PieceOutcome); expect(next).toEqual(plant.outcomes(order)); expect(isWorkOrderQuality(next, PFD005)).toBe(true);
    const closable = example<WorkOrderQuality>('qualityClosable'); expect(withOutcome({ ...closable, closable: false }, closable.pieces[0]).closable).toBe(false);
  });
});
