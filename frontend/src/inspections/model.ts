import { firstNeverInspected, pieceId, pieceNumber, rangeFrom, type PieceRange } from '../pieces/identity';
import { isOrderId, isPieceId } from '../routing';
import { closed, distinct, increasing, int32, integer, orderCode, record, sameId, text, utc } from '../validation';
export const defectLabels = { DIMENSION_OUT_OF_TOLERANCE: 'Dimensione fuori tolleranza', SURFACE_DEFECT: 'Difetto superficiale',
  DRILLING_MISALIGNED: 'Foratura fuori asse', MATERIAL_DEFECT: 'Difetto del materiale', OTHER: 'Altro' } as const;
export type DefectCode = keyof typeof defectLabels;
export type Outcome = 'ACCEPTED' | 'REJECTED';
export interface InspectionReport { outcome: Outcome; defectCode?: DefectCode; notes?: string }
export interface Inspection extends InspectionReport { inspectionNumber: number; inspectionId: string; inspectedAt: string }
export type PieceStatus = 'AWAITING_INSPECTION' | 'ACCEPTED' | 'REJECTED' | 'AWAITING_REINSPECTION';
export interface Piece { pieceId: string; workOrderId: string; status: PieceStatus; nextInspectionNumber: number | null; inspections: Inspection[] }
export interface PieceSummary { pieceId: string; status: Exclude<PieceStatus, 'AWAITING_INSPECTION'>; inspectionCount: number }
export interface LotCounts { awaitingInspection: number; accepted: number; rejected: number; awaitingReinspection: number }
export interface Lot { workOrderId: string; workOrderCode: string; quantity: number; openedAt: string; firstPieceId: string; lastPieceId: string;
  counts: LotCounts; pieces: PieceSummary[] }
export interface OpenLot { workOrderId: string; workOrderCode: string; quantity: number; openedAt: string; counts: LotCounts; lotUrl: string }
export const statusLabels: Record<PieceStatus, string> = { AWAITING_INSPECTION: 'Da verificare', ACCEPTED: 'Accettato', REJECTED: 'Respinto, attende Produzione', AWAITING_REINSPECTION: 'Da riverificare' };
export const outcomeLabels: Record<Outcome, string> = { ACCEPTED: 'accettato', REJECTED: 'respinto' };

export function isReport(value: Record<string, unknown>): boolean {
  if ('notes' in value && !text(value.notes, 500)) return false;
  return value.outcome === 'REJECTED' ? typeof value.defectCode === 'string' && Object.hasOwn(defectLabels, value.defectCode)
    : value.outcome === 'ACCEPTED' && !('defectCode' in value);
}
const isInspection = (value: unknown): value is Inspection => record(value) && closed(value, 'inspectionNumber inspectionId outcome defectCode notes inspectedAt')
  && integer(value.inspectionNumber, int32) && isOrderId(value.inspectionId) && utc(value.inspectedAt) && isReport(value);
export const sameReport = (a: InspectionReport, b: InspectionReport) => a.outcome === b.outcome && a.defectCode === b.defectCode && a.notes === b.notes;
export function isPiece(value: unknown, orderId: string, id: string): value is Piece {
  if (!record(value) || !closed(value, 'pieceId workOrderId status nextInspectionNumber inspections') || value.pieceId !== id || !isPieceId(value.pieceId)
    || !isOrderId(value.workOrderId) || !sameId(value.workOrderId, orderId) || !Array.isArray(value.inspections)) return false;
  const history: unknown[] = value.inspections; const last = history.length;
  // Numeri consecutivi da 1; dopo un esito positivo non esistono altre verifiche.
  if (!history.every((item, index) => isInspection(item) && item.inspectionNumber === index + 1 && (item.outcome === 'REJECTED' || index === last - 1))) return false;
  const outcome = (history.at(-1) as Inspection | undefined)?.outcome;
  switch (value.status) {
    case 'AWAITING_INSPECTION': return last === 0 && value.nextInspectionNumber === 1;
    case 'AWAITING_REINSPECTION': return outcome === 'REJECTED' && value.nextInspectionNumber === last + 1;
    case 'ACCEPTED': case 'REJECTED': return outcome === value.status && value.nextInspectionNumber === null;
    default: return false;
  }
}
function isCounts(value: unknown, quantity: number): value is LotCounts {
  const fields = ['awaitingInspection', 'accepted', 'rejected', 'awaitingReinspection'];
  return record(value) && closed(value, fields.join(' ')) && fields.every(field => integer(value[field], int32, 0))
    && fields.reduce((sum, field) => sum + (value[field] as number), 0) === quantity;
}
function countsOf(quantity: number, pieces: PieceSummary[]): LotCounts {
  const count = (status: PieceStatus) => pieces.filter(piece => piece.status === status).length;
  return { awaitingInspection: quantity - pieces.length, accepted: count('ACCEPTED'), rejected: count('REJECTED'), awaitingReinspection: count('AWAITING_REINSPECTION') };
}
const sameCounts = (a: LotCounts, b: LotCounts) => a.awaitingInspection === b.awaitingInspection && a.accepted === b.accepted && a.rejected === b.rejected && a.awaitingReinspection === b.awaitingReinspection;
export const lotRange = (lot: Pick<Lot, 'firstPieceId' | 'lastPieceId' | 'workOrderCode' | 'quantity'>) => rangeFrom(lot.firstPieceId, lot.lastPieceId, lot.workOrderCode, lot.quantity);
export function isLot(value: unknown, orderId: string): value is Lot {
  if (!record(value) || !closed(value, 'workOrderId workOrderCode quantity openedAt firstPieceId lastPieceId counts pieces')
    || !isOrderId(value.workOrderId) || !sameId(value.workOrderId, orderId) || !orderCode(value.workOrderCode) || !integer(value.quantity, int32) || !utc(value.openedAt)
    || !isPieceId(value.firstPieceId) || !isPieceId(value.lastPieceId) || !isCounts(value.counts, value.quantity) || !Array.isArray(value.pieces)) return false;
  const range = rangeFrom(value.firstPieceId, value.lastPieceId, value.workOrderCode, value.quantity); const pieces: unknown[] = value.pieces;
  if (!range || !pieces.every((item): item is PieceSummary => record(item) && closed(item, 'pieceId status inspectionCount') && isPieceId(item.pieceId)
    && ['ACCEPTED', 'REJECTED', 'AWAITING_REINSPECTION'].includes(String(item.status)) && integer(item.inspectionCount, int32))) return false;
  const numbers = pieces.map(piece => pieceNumber(range, piece.pieceId) ?? 0);
  return !numbers.includes(0) && increasing(numbers) && sameCounts(countsOf(value.quantity, pieces), value.counts);
}
// Le frazioni di secondo hanno lunghezza variabile e più cifre di quante ne conservi Date.
const comparable = (instant: string) => `${instant.slice(0, 19)}.${instant.slice(20, -1).padEnd(9, '0')}`;
export function isOpenLots(value: unknown): value is { lots: OpenLot[] } {
  if (!record(value) || !closed(value, 'lots') || !Array.isArray(value.lots)) return false;
  const lots: unknown[] = value.lots;
  if (!lots.every((lot): lot is OpenLot => record(lot) && closed(lot, 'workOrderId workOrderCode quantity openedAt counts lotUrl') && isOrderId(lot.workOrderId)
    && orderCode(lot.workOrderCode) && integer(lot.quantity, int32) && utc(lot.openedAt) && isCounts(lot.counts, lot.quantity)
    && lot.counts.awaitingInspection + lot.counts.awaitingReinspection > 0 && typeof lot.lotUrl === 'string'
    && lot.lotUrl.toLowerCase() === `/api/quality/work-orders/${lot.workOrderId.toLowerCase()}/lot`)) return false;
  return distinct(lots.map(lot => lot.workOrderId.toLowerCase())) && distinct(lots.map(lot => lot.workOrderCode)) && lots.every((lot, index) => {
    if (index === 0) return true;
    const before = lots[index - 1]; const [a, b] = [comparable(before.openedAt), comparable(lot.openedAt)];
    return a < b || (a === b && before.workOrderCode < lot.workOrderCode);
  });
}
export const allAccepted = (lot: Lot) => lot.counts.accepted === lot.quantity;
/** Lotto dopo una risposta valida sul pezzo, in attesa della rilettura. */
export function withPiece(lot: Lot, piece: Piece): Lot {
  const range = lotRange(lot); if (!range || piece.status === 'AWAITING_INSPECTION') return lot;
  const summary = { pieceId: piece.pieceId, status: piece.status, inspectionCount: piece.inspections.length };
  const pieces = [...lot.pieces.filter(item => item.pieceId !== piece.pieceId), summary].sort((a, b) => pieceNumber(range, a.pieceId)! - pieceNumber(range, b.pieceId)!);
  return { ...lot, pieces, counts: countsOf(lot.quantity, pieces) };
}
export interface Proposal { pieceId: string; reinspection: boolean }
/** Il primo pezzo mai verificato; finiti quelli, il primo da riverificare. */
export function nextPiece(lot: Lot, range: PieceRange | undefined = lotRange(lot)): Proposal | undefined {
  const fresh = range && firstNeverInspected(range, lot.pieces);
  if (range && fresh !== undefined) return { pieceId: pieceId(range, fresh), reinspection: false };
  const again = lot.pieces.find(piece => piece.status === 'AWAITING_REINSPECTION');
  return again && { pieceId: again.pieceId, reinspection: true };
}
