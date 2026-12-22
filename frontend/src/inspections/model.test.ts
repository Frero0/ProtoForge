import { describe, expect, it } from 'vitest';
import { checkDraft, emptyDraft, type Draft } from '../components/InspectionForm';
import { PF026, PFD005, Plant, planning, qualityData } from '../test/plant';
import { lastInspection } from './last';
import { isLot, isOpenLots, isPiece, isReport, nextPiece, withPiece, type Lot, type OpenLot, type Piece } from './model';
const example = <T,>(name: string) => structuredClone(qualityData.examples[name]) as T; const P020 = 'PF-026-P020';
const valid: Record<string, (value: unknown) => boolean> = { Piece: value => isPiece(value, PF026, P020), Lot: value => isLot(value, PF026), OpenLots: isOpenLots,
  InspectionCommand: value => !!value && typeof value === 'object' && Object.keys(value).every(key => ['outcome', 'defectCode', 'notes'].includes(key)) && isReport(value as Record<string, unknown>) };
describe('risposte di Qualità', () => {
  it.each([['pieceAwaitingInspection', 'Piece'], ['pieceRejected', 'Piece'], ['pieceAwaitingReinspection', 'Piece'], ['pieceAccepted', 'Piece'], ['lotOpened', 'Lot'], ['lotWithRejection', 'Lot'],
    ['lotAllAccepted', 'Lot'], ['openLotsEmpty', 'OpenLots'], ['openLots', 'OpenLots'], ['inspectionAccepted', 'InspectionCommand'], ['inspectionRejected', 'InspectionCommand']])('accetta %s', (name, schema) =>
    expect(valid[schema](example(name))).toBe(true));
  it.each([...qualityData.validationCounterexamples, ...qualityData.semanticCounterexamples].filter(item => valid[item.schema!]))('rifiuta $id ($schema)', item => expect(valid[item.schema!](item.value)).toBe(false));
  it('non accetta un altro pezzo, un’altra commessa o una verifica dopo l’accettazione', () => {
    expect(isPiece(example('pieceRejected'), PF026, 'PF-026-P019')).toBe(false); expect(isPiece(example('pieceRejected'), PFD005, P020)).toBe(false); expect(isLot(example('lotOpened'), PFD005)).toBe(false);
    const piece = example<Piece>('pieceAccepted'); piece.inspections = [{ ...piece.inspections[1], inspectionNumber: 1 }, { ...piece.inspections[1], inspectionNumber: 2 }]; expect(isPiece(piece, PF026, P020)).toBe(false);
  });
  it('rifiuta pezzi fuori intervallo, ripetuti o in disordine e conteggi diversi dall’elenco', () => {
    const lot = example<Lot>('lotWithRejection'); const change = (pieces: Lot['pieces']) => isLot({ ...lot, pieces }, PF026);
    expect(change([...lot.pieces].reverse())).toBe(false); expect(change([lot.pieces[0], ...lot.pieces.slice(0, 19)])).toBe(false);
    expect(change([...lot.pieces.slice(0, 19), { ...lot.pieces[19], pieceId: 'PF-026-P021' }])).toBe(false); expect(change(lot.pieces.slice(1))).toBe(false);
  });
  it.each(planning.pieceIdentityExamples)('accetta il lotto intero di $workOrderCode senza elencarne i pezzi', ({ workOrderCode, quantity, first, last }) => {
    const lot = { ...example<Lot>('lotOpened'), workOrderCode, quantity, firstPieceId: first, lastPieceId: last, counts: { awaitingInspection: quantity, accepted: 0, rejected: 0, awaitingReinspection: 0 } };
    expect(isLot(lot, PF026)).toBe(true); expect(nextPiece(lot)).toEqual({ pieceId: first, reinspection: false });
  });
  it('confronta gli istanti dell’elenco oltre i millisecondi', () => {
    const { lots } = example<{ lots: OpenLot[] }>('openLots'); const at = (a: string, b: string) => isOpenLots({ lots: [{ ...lots[0], openedAt: a }, { ...lots[1], openedAt: b }] });
    expect(at('2026-12-16T14:30:02.0001Z', '2026-12-16T14:30:02.000200Z')).toBe(true); expect(at('2026-12-16T14:30:02.0002Z', '2026-12-16T14:30:02.000100Z')).toBe(false);
    expect(at('2026-12-16T14:30:02Z', '2026-12-16T14:30:02.1Z')).toBe(true); // Stesso istante scritto in due modi: decide il codice della commessa.
    expect(at('2026-12-16T14:30:02.10Z', '2026-12-16T14:30:02.1Z')).toBe(lots[0].workOrderCode < lots[1].workOrderCode);
    const same = lots.map(lot => ({ ...lot, openedAt: '2026-12-16T14:30:02Z' })).sort((a, b) => a.workOrderCode < b.workOrderCode ? -1 : 1);
    expect(isOpenLots({ lots: same })).toBe(true); expect(isOpenLots({ lots: [...same].reverse() })).toBe(false);
  });
  it('il lotto aggiornato con la risposta resta coerente e la proposta avanza', () => {
    const plant = new Plant(); plant.openLot(PFD005); const order = plant.order(PFD005); const start = plant.lot(order) as Lot;
    plant.inspect(PFD005, 'PF-DEMO-005-P002', 1, { outcome: 'ACCEPTED' }); let lot = withPiece(start, plant.piece(order, 2) as Piece); expect(isLot(lot, PFD005)).toBe(true); expect(nextPiece(lot)?.pieceId).toBe('PF-DEMO-005-P001');
    plant.inspect(PFD005, 'PF-DEMO-005-P001', 1, { outcome: 'REJECTED', defectCode: 'OTHER' }); lot = withPiece(lot, plant.piece(order, 1) as Piece); expect(lot).toEqual(plant.lot(order)); expect(nextPiece(lot)?.pieceId).toBe('PF-DEMO-005-P003');
  });
  it('finiti i pezzi mai verificati propone quelli da riverificare', () => {
    const lot = example<Lot>('lotWithRejection'); expect(nextPiece(lot)).toBeUndefined();
    lot.pieces[19].status = 'AWAITING_REINSPECTION'; expect(nextPiece(lot)).toEqual({ pieceId: P020, reinspection: true });
  });
});
describe('modulo della verifica', () => {
  const draft = (change: Partial<Draft>): Draft => ({ ...emptyDraft(1), ...change });
  it('chiede l’esito, e il difetto solo per un respinto', () => {
    expect(checkDraft(draft({})).errors).toHaveProperty('outcome'); expect(checkDraft(draft({ outcome: 'REJECTED' })).errors).toHaveProperty('defectCode');
    expect(checkDraft(draft({ outcome: 'REJECTED', defectCode: 'OTHER' })).report).toEqual({ outcome: 'REJECTED', defectCode: 'OTHER' });
    expect(checkDraft(draft({ outcome: 'ACCEPTED', defectCode: 'OTHER', notes: '  ' })).report).toEqual({ outcome: 'ACCEPTED' });
  });
  it('conta 500 caratteri Unicode e conserva le note come scritte', () => {
    expect(checkDraft(draft({ outcome: 'ACCEPTED', notes: '🔩'.repeat(500) })).report?.notes).toBe('🔩'.repeat(500)); expect(checkDraft(draft({ outcome: 'ACCEPTED', notes: 'a'.repeat(501) })).errors).toHaveProperty('notes');
    expect(checkDraft(draft({ outcome: 'ACCEPTED', notes: ' foro \n' })).report?.notes).toBe(' foro \n');
  });
  it('accetta l’ultima verifica dalla navigazione solo se è ben formata', () => {
    const last = { pieceId: P020, inspectionNumber: 1, outcome: 'ACCEPTED' }; expect(lastInspection({ lastInspection: last })).toEqual(last);
    for (const wrong of [null, {}, { lastInspection: { ...last, pieceId: 'x' } }, { lastInspection: { ...last, outcome: 'ALTRO' } }, { lastInspection: { ...last, extra: 1 } }]) expect(lastInspection(wrong)).toBeUndefined();
  });
});
