import type { ApiClient } from '../api/client';
import { completeRework, requestRework } from '../api/reworks';
import type { Command } from '../commands/CommandRun';
import { reworkFor, withOutcome, type PieceOutcome, type WorkOrderQuality } from './model';
const find = (state: WorkOrderQuality, pieceId: string) => state.pieces.find(piece => piece.pieceId === pieceId);
export function decisionCommand(api: ApiClient, orderId: string, pieceId: string, inspectionNumber: number): Command<WorkOrderQuality, PieceOutcome> {
  return {
    name: `decisione di rilavorare ${pieceId}`,
    send: () => requestRework(api, orderId, pieceId, inspectionNumber),
    registered: state => { const piece = find(state, pieceId); return reworkFor(piece, inspectionNumber) && piece; },
    unchanged: state => { const piece = find(state, pieceId); return piece?.status === 'REJECTED' && piece.inspectionNumber === inspectionNumber; },
    readBeforeRepeat: false, apply: withOutcome,
    confirmation: (_piece, replay) => replay ? `La rilavorazione di ${pieceId} per la verifica ${inspectionNumber} era già stata decisa.` : `Rilavorazione di ${pieceId} decisa per la verifica ${inspectionNumber}.`,
  };
}
export function reworkCompletionCommand(api: ApiClient, orderId: string, pieceId: string, inspectionNumber: number): Command<WorkOrderQuality, PieceOutcome> {
  return {
    name: `completamento della rilavorazione di ${pieceId}`,
    send: () => completeRework(api, orderId, pieceId, inspectionNumber),
    registered: state => { const piece = find(state, pieceId); return reworkFor(piece, inspectionNumber)?.status === 'COMPLETED' ? piece : undefined; },
    unchanged: state => reworkFor(find(state, pieceId), inspectionNumber)?.status === 'REQUESTED',
    readBeforeRepeat: false, apply: withOutcome,
    confirmation: () => `Rilavorazione di ${pieceId} completata per la verifica ${inspectionNumber}. Fra qualche secondo il pezzo torna da riverificare in Qualità, con lo stesso ID.`,
  };
}
