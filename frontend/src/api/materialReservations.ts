import { ApiError, type ApiClient } from './client';
import { isOrderId } from '../routing';
import { isAttempt, isPersistedRejection, record, sameId, type Attempt, type Decision } from '../reservations/model';
export type ReservationResult = { kind: 'attempt'; attempt: Attempt; httpStatus: number }
  | { kind: 'rejected'; decision: Decision; httpStatus: number } | { kind: 'blocked'; requestId: string };
function endpoint(orderId: string, requestId?: string) {
  if (!isOrderId(orderId) || (requestId !== undefined && !isOrderId(requestId))) throw new Error('ID non valido');
  return `/api/production/work-orders/${orderId}/material-reservations${requestId ? `/${requestId}` : ''}`;
}
function invalid(status?: number, command = false): never { throw new ApiError('invalid', status, { outcomeUnconfirmed: command }); }
export async function readReservation(api: ApiClient, orderId: string, requestId: string, signal?: AbortSignal) {
  const response = await api.get(endpoint(orderId, requestId), signal, { expectJson: true });
  if (response.status !== 200 || !isAttempt(response.data, orderId, requestId)) return invalid(response.status);
  return response.data;
}
export async function reservationCommand(api: ApiClient, orderId: string, operation: 'request' | 'reconcile' | 'release', id: string): Promise<ReservationResult> {
  if (!isOrderId(id)) throw new Error('ID non valido');
  const path = endpoint(orderId, operation === 'request' ? undefined : id);
  try {
    const options = { timeoutMs: operation === 'reconcile' ? 20000 : 15000, recoverableCommand: true, expectJson: true,
      ...(operation === 'request' ? { idempotencyKey: id } : {}) };
    const response = operation === 'release' ? await api.put(`${path}/release`, {}, undefined, options)
      : await api.post(operation === 'reconcile' ? `${path}/reconcile` : path, {}, undefined, options);
    if (!isAttempt(response.data, orderId, operation === 'request' ? undefined : id)) return invalid(response.status, true);
    const status = response.data.status;
    const allowed = operation === 'request' ? { 201: ['RESERVED'], 200: ['RESERVED', 'RELEASED'], 202: ['PENDING', 'UNKNOWN', 'RELEASE_PENDING'] }
      : operation === 'release' ? { 200: ['RELEASED'], 202: ['RELEASE_PENDING'] }
        : { 200: ['RESERVED', 'REJECTED', 'RELEASED'], 202: ['UNKNOWN', 'RELEASE_PENDING'] };
    if (!(allowed as Record<number, string[]>)[response.status]?.includes(status)) return invalid(response.status, true);
    return { kind: 'attempt', attempt: response.data, httpStatus: response.status };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.kind === 'unauthorized' || error.kind === 'forbidden' || error.outcomeUnconfirmed) throw error;
    const p = error.problem;
    if (!record(p) || p.status !== error.status || typeof p.type !== 'string' || typeof p.title !== 'string') return invalid(error.status, true);
    if (operation === 'request' && isPersistedRejection(p, orderId)) return { kind: 'rejected', decision: p.decision, httpStatus: error.status! };
    if (operation === 'request' && error.status === 409 && p.code === 'ACTIVE_RESERVATION_EXISTS' && !('decision' in p)
      && isOrderId(p.blockingRequestId) && isOrderId(p.requestId) && sameId(p.requestId, p.blockingRequestId)) {
      return { kind: 'blocked', requestId: p.blockingRequestId };
    }
    const known: Record<string, number> = { VALIDATION_ERROR: 400, UNSUPPORTED_MEDIA_TYPE: 415,
      ORDER_NOT_FOUND: 404, REQUEST_NOT_FOUND: 404, DEMAND_NOT_DEFINED: 422, DEMAND_OUT_OF_RANGE: 422,
      IDEMPOTENCY_KEY_REUSED: 409, RESERVATION_NOT_ACTIVE: 409, ...(operation === 'release' ? { RESERVATION_IN_USE: 409 } : {}) };
    if ('decision' in p || known[String(p.code)] !== error.status
      || (['IDEMPOTENCY_KEY_REUSED', 'RESERVATION_NOT_ACTIVE', 'RESERVATION_IN_USE'].includes(String(p.code)) && (!isOrderId(p.requestId) || typeof p.stateUrl !== 'string'))) return invalid(error.status, true);
    throw error;
  }
}
