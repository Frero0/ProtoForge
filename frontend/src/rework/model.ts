import { pieceNumber, rangeOf } from '../pieces/identity';
import { isOrderId, isPieceId } from '../routing';
import { closed, distinct, increasing, int32, integer, matches, orderCode, record, sameId, utc } from '../validation';
export interface Rework { reworkId: string; inspectionNumber: number; status: 'REQUESTED' | 'COMPLETED'; requestedAt: string; completedAt?: string }
export type OutcomeStatus = 'REJECTED' | 'IN_REWORK' | 'AWAITING_REINSPECTION' | 'ACCEPTED';
export interface PieceOutcome { pieceId: string; status: OutcomeStatus; inspectionNumber: number; outcome: 'ACCEPTED' | 'REJECTED'; defectCode?: string;
  inspectedAt: string; reworks: Rework[] }
export interface QualityCounts { awaitingOutcome: number; accepted: number; rejected: number; inRework: number; awaitingReinspection: number }
export interface WorkOrderQuality { workOrderId: string; workOrderCode: string; quantity: number; closable: boolean; counts: QualityCounts; pieces: PieceOutcome[] }
export const outcomeStatusLabels: Record<OutcomeStatus, string> = { REJECTED: 'Respinto, da decidere', IN_REWORK: 'In rilavorazione',
  AWAITING_REINSPECTION: 'Rilavorato, attende la nuova verifica', ACCEPTED: 'Accettato' };
export const reworkFor = (piece: PieceOutcome | undefined, inspectionNumber: number) => piece?.reworks.find(item => item.inspectionNumber === inspectionNumber);

const isRework = (value: unknown): value is Rework => record(value) && closed(value, 'reworkId inspectionNumber status requestedAt completedAt') && isOrderId(value.reworkId)
  && integer(value.inspectionNumber, int32) && utc(value.requestedAt) && (value.status === 'COMPLETED' ? utc(value.completedAt) : value.status === 'REQUESTED' && !('completedAt' in value));
export function isPieceOutcome(value: unknown): value is PieceOutcome {
  if (!record(value) || !closed(value, 'pieceId status inspectionNumber outcome defectCode inspectedAt reworks') || !isPieceId(value.pieceId)
    || !integer(value.inspectionNumber, int32) || !utc(value.inspectedAt) || !Array.isArray(value.reworks)) return false;
  const reworks: unknown[] = value.reworks; const latest = value.inspectionNumber;
  if (!reworks.every(isRework) || !increasing(reworks.map(item => item.inspectionNumber)) || reworks.some(item => item.inspectionNumber > latest)
    || !distinct(reworks.map(item => item.reworkId.toLowerCase()))) return false;
  // Il codice del difetto è di Qualità: si controlla la forma, non il significato.
  if (value.outcome === 'REJECTED' ? !matches(value.defectCode, /^[A-Z][A-Z0-9_]{0,31}$/) : value.outcome !== 'ACCEPTED' || 'defectCode' in value) return false;
  const current = reworks.find(item => item.inspectionNumber === latest)?.status;
  switch (value.status) {
    case 'ACCEPTED': return value.outcome === 'ACCEPTED' && !current;
    case 'REJECTED': return value.outcome === 'REJECTED' && !current;
    case 'IN_REWORK': return value.outcome === 'REJECTED' && current === 'REQUESTED';
    case 'AWAITING_REINSPECTION': return value.outcome === 'REJECTED' && current === 'COMPLETED';
    default: return false;
  }
}
function countsOf(quantity: number, pieces: PieceOutcome[]): QualityCounts {
  const count = (status: OutcomeStatus) => pieces.filter(piece => piece.status === status).length;
  return { awaitingOutcome: quantity - pieces.length, accepted: count('ACCEPTED'), rejected: count('REJECTED'), inRework: count('IN_REWORK'), awaitingReinspection: count('AWAITING_REINSPECTION') };
}
export function isWorkOrderQuality(value: unknown, orderId: string): value is WorkOrderQuality {
  if (!record(value) || !closed(value, 'workOrderId workOrderCode quantity closable counts pieces') || !isOrderId(value.workOrderId) || !sameId(value.workOrderId, orderId)
    || !orderCode(value.workOrderCode) || !integer(value.quantity, int32) || typeof value.closable !== 'boolean' || !Array.isArray(value.pieces)) return false;
  const pieces: unknown[] = value.pieces; if (!pieces.every(isPieceOutcome)) return false;
  const range = rangeOf(value.workOrderCode, value.quantity); const numbers = pieces.map(piece => pieceNumber(range, piece.pieceId) ?? 0);
  if (numbers.includes(0) || !increasing(numbers)) return false;
  const expected = countsOf(value.quantity, pieces); const counts = value.counts; const fields = Object.keys(expected) as (keyof QualityCounts)[];
  return record(counts) && closed(counts, fields.join(' ')) && fields.every(field => counts[field] === expected[field]) && value.closable === (expected.accepted === value.quantity);
}
/** Esiti dopo una risposta valida sul pezzo. `closable` non si ricalcola: lo dice solo il servizio, alla rilettura. */
export function withOutcome(quality: WorkOrderQuality, piece: PieceOutcome): WorkOrderQuality {
  const pieces = quality.pieces.map(item => item.pieceId === piece.pieceId ? piece : item);
  return { ...quality, pieces, counts: countsOf(quality.quantity, pieces) };
}
const priority: OutcomeStatus[] = ['REJECTED', 'IN_REWORK', 'AWAITING_REINSPECTION', 'ACCEPTED'];
/** Prima i respinti da decidere; a parità di stato resta l'ordine di numero. */
export const byUrgency = (pieces: PieceOutcome[]) => [...pieces].sort((a, b) => priority.indexOf(a.status) - priority.indexOf(b.status));
