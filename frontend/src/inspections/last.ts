import { isPieceId } from '../routing';
import { closed, int32, integer, record } from '../validation';
import type { Outcome } from './model';
/** L'ultima verifica registrata accompagna la navigazione verso il pezzo successivo o il lotto. */
export interface LastInspection { pieceId: string; inspectionNumber: number; outcome: Outcome }
export function lastInspection(state: unknown): LastInspection | undefined {
  const last = record(state) ? state.lastInspection : undefined;
  return record(last) && closed(last, 'pieceId inspectionNumber outcome') && isPieceId(last.pieceId) && integer(last.inspectionNumber, int32)
    && (last.outcome === 'ACCEPTED' || last.outcome === 'REJECTED') ? last as unknown as LastInspection : undefined;
}
