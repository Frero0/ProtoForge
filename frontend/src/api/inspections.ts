import type { ApiClient } from './client';
import { commandOptions } from './problems';
import { readValid, sendValid } from './reading';
import { isLot, isOpenLots, isPiece, sameReport, type InspectionReport, type Piece } from '../inspections/model';
import { isOrderId, isPieceId } from '../routing';
function orderUrl(orderId: string) {
  if (!isOrderId(orderId)) throw new Error('ID non valido');
  return `/api/quality/work-orders/${orderId}`;
}
function pieceUrl(orderId: string, pieceId: string) {
  if (!isPieceId(pieceId)) throw new Error('ID non valido');
  return `${orderUrl(orderId)}/pieces/${pieceId}`;
}
export const readOpenLots = async (api: ApiClient, signal?: AbortSignal) => (await readValid('quality', api.get('/api/quality/lots', signal, { expectJson: true }), isOpenLots)).lots;
export const readLot = (api: ApiClient, orderId: string, signal?: AbortSignal) =>
  readValid('quality', api.get(`${orderUrl(orderId)}/lot`, signal, { expectJson: true }), data => isLot(data, orderId));
export const readPiece = (api: ApiClient, orderId: string, pieceId: string, signal?: AbortSignal) =>
  readValid('quality', api.get(pieceUrl(orderId, pieceId), signal, { expectJson: true }), data => isPiece(data, orderId, pieceId));
/** 201 se registrata ora, 200 se era già registrata identica; in entrambi i casi lo storico deve contenerla. */
export function inspectPiece(api: ApiClient, orderId: string, pieceId: string, inspectionNumber: number, report: InspectionReport) {
  return sendValid('quality', api.put(`${pieceUrl(orderId, pieceId)}/inspections/${inspectionNumber}`, report, undefined, commandOptions), [201, 200],
    (data): data is Piece => { if (!isPiece(data, orderId, pieceId)) return false; const saved = data.inspections[inspectionNumber - 1]; return !!saved && sameReport(saved, report); });
}
