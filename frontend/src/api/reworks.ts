import type { ApiClient } from './client';
import { commandOptions } from './problems';
import { readValid, sendValid } from './reading';
import { isPieceOutcome, isWorkOrderQuality, reworkFor, type PieceOutcome } from '../rework/model';
import { isOrderId, isPieceId } from '../routing';
function orderUrl(orderId: string) {
  if (!isOrderId(orderId)) throw new Error('ID non valido');
  return `/api/production/work-orders/${orderId}`;
}
function reworkUrl(orderId: string, pieceId: string, inspectionNumber: number) {
  if (!isPieceId(pieceId)) throw new Error('ID non valido');
  return `${orderUrl(orderId)}/pieces/${pieceId}/reworks/${inspectionNumber}`;
}
export const readQuality = (api: ApiClient, orderId: string, signal?: AbortSignal) =>
  readValid('rework', api.get(`${orderUrl(orderId)}/quality`, signal, { expectJson: true }), data => isWorkOrderQuality(data, orderId));
/** 201 se decisa ora, 200 se era già decisa: in entrambi i casi la risposta deve contenere la rilavorazione. */
export const requestRework = (api: ApiClient, orderId: string, pieceId: string, inspectionNumber: number) =>
  sendValid('rework', api.put(reworkUrl(orderId, pieceId, inspectionNumber), {}, undefined, commandOptions), [201, 200],
    (data): data is PieceOutcome => isPieceOutcome(data) && data.pieceId === pieceId && !!reworkFor(data, inspectionNumber));
export const completeRework = (api: ApiClient, orderId: string, pieceId: string, inspectionNumber: number) =>
  sendValid('rework', api.post(`${reworkUrl(orderId, pieceId, inspectionNumber)}/completion`, {}, undefined, commandOptions), [200],
    (data): data is PieceOutcome => isPieceOutcome(data) && data.pieceId === pieceId && reworkFor(data, inspectionNumber)?.status === 'COMPLETED');
