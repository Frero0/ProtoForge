import type { ApiClient } from '../api/client';
import { inspectPiece } from '../api/inspections';
import type { Command } from '../commands/CommandRun';
import { outcomeLabels, sameReport, withPiece, type InspectionReport, type Lot, type Piece } from './model';
export interface PieceState { piece: Piece; lot: Lot }
export function inspectionCommand(api: ApiClient, orderId: string, pieceId: string, inspectionNumber: number, report: InspectionReport): Command<PieceState, Piece> {
  const result = `${pieceId} ${outcomeLabels[report.outcome]} alla verifica ${inspectionNumber}`;
  return {
    name: `verifica ${inspectionNumber} di ${pieceId}, ${outcomeLabels[report.outcome]}`,
    send: () => inspectPiece(api, orderId, pieceId, inspectionNumber, report),
    registered: ({ piece }) => { const saved = piece.inspections[inspectionNumber - 1]; return saved && sameReport(saved, report) ? piece : undefined; },
    unchanged: ({ piece }) => piece.nextInspectionNumber === inspectionNumber,
    readBeforeRepeat: false,
    apply: (state, piece) => ({ piece, lot: withPiece(state.lot, piece) }),
    confirmation: (_piece, replay) => replay ? `La verifica era già registrata con lo stesso contenuto: ${result}.` : `${result}.`,
  };
}
