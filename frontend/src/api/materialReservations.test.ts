import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
import { readReservation, reservationCommand } from './materialReservations';
import { jsonResponse } from '../test/productionFixtures';
import { attempt, key, orderId, requestId, reservationDemo, reservationContract } from '../test/reservationFixtures';
import { planning, steps } from '../test/plant';
function fixture(response = jsonResponse(attempt(), 201)) {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response); const unauthorized = vi.fn();
  const api = createApiClient({ origin: 'http://localhost:5173', token: () => 'test-only-token', unauthorized, transport });
  return { api, transport, unauthorized };
}
describe('client unico e operazioni della riserva', () => {
  it('richiede con chiave e corpo vuoto, senza cambiare la destinazione del bearer', async () => {
    const { api, transport } = fixture(); await reservationCommand(api, orderId, 'request', key);
    expect(transport).toHaveBeenCalledOnce(); expect(transport.mock.calls[0][1]).toMatchObject({
      method: 'POST', body: '{}', headers: { 'Idempotency-Key': key, 'Content-Type': 'application/json' }, redirect: 'error', credentials: 'omit' });
  });
  it.each(['productionReserved', 'productionReleased'])('un replay 200 mantiene lo stato %s', async name => {
    const { api } = fixture(jsonResponse(attempt(name))); expect(await reservationCommand(api, orderId, 'request', key))
      .toMatchObject({ kind: 'attempt', attempt: { status: attempt(name).status } });
  });
  it.each(['productionPending', 'productionUnknown', 'productionReleasePending'])('202 non conferma %s', async name => {
    const { api } = fixture(jsonResponse(attempt(name), 202)); expect(await reservationCommand(api, orderId, 'request', key))
      .toMatchObject({ kind: 'attempt', attempt: { status: attempt(name).status } });
  });
  it('reconcile 200 REJECTED è un rifiuto, PUT release 200 RELEASED non riattiva', async () => {
    const { api, transport } = fixture(jsonResponse(attempt('productionRejected')));
    expect(await reservationCommand(api, orderId, 'reconcile', requestId)).toMatchObject({ attempt: { status: 'REJECTED' } });
    transport.mockResolvedValue(jsonResponse(attempt('productionReleased')));
    await reservationCommand(api, orderId, 'release', requestId);
    expect(transport.mock.calls[1][1]).toMatchObject({ method: 'PUT', body: '{}' });
  });
  it.each(['productionInsufficientStockProblem', 'productionMaterialNotUsableProblem', 'productionActiveReservationProblem'])(
    'conserva decision e ID dal Problem %s', async name => {
      const problem = reservationDemo.examples[name] as { status: number };
      const { api } = fixture(jsonResponse(problem, problem.status, 'application/problem+json'));
      await expect(reservationCommand(api, orderId, 'request', key)).resolves.toMatchObject({ kind: 'rejected', decision: { status: 'REJECTED' } });
    });
  it.each([401, 403])('preserva %i senza reinvii o accessi automatici', async status => {
    const { api, transport, unauthorized } = fixture(jsonResponse({}, status));
    await expect(reservationCommand(api, orderId, 'request', key)).rejects.toMatchObject({ status, outcomeUnconfirmed: false });
    expect(transport).toHaveBeenCalledOnce(); expect(unauthorized).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  });
  it.each([502, 503, 504, 500])('comando %i incerto, lettura ordinaria senza falsa decisione', async status => {
    const { api, transport } = fixture(jsonResponse({}, status));
    await expect(reservationCommand(api, orderId, 'release', requestId)).rejects.toMatchObject({ status, outcomeUnconfirmed: true });
    await expect(readReservation(api, orderId, requestId)).rejects.toMatchObject({ status, outcomeUnconfirmed: false });
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it.each([400, 409, 422, 415])('corpo non valido nel comando %i lascia esito incerto', async status => {
    const { api } = fixture(jsonResponse({}, status)); await expect(reservationCommand(api, orderId, 'request', key))
      .rejects.toMatchObject({ kind: 'invalid', outcomeUnconfirmed: true });
  });
  it.each([['VALIDATION_ERROR', 400], ['UNSUPPORTED_MEDIA_TYPE', 415], ['ORDER_NOT_FOUND', 404], ['REQUEST_NOT_FOUND', 404],
    ['DEMAND_NOT_DEFINED', 422], ['DEMAND_OUT_OF_RANGE', 422], ['IDEMPOTENCY_KEY_REUSED', 409], ['RESERVATION_NOT_ACTIVE', 409]])(
    'mantiene il rifiuto certo %s senza confonderlo con un guasto', async (code, status) => {
      const base = reservationContract.paths['/api/production/work-orders/{orderId}/material-reservations'].post.responses['400'].content['application/problem+json'].example;
      const problem = { ...base, code, status, requestId, stateUrl: `/api/production/work-orders/${orderId}/material-reservations/${requestId}` };
      const { api, transport } = fixture(jsonResponse(problem, Number(status), 'application/problem+json'));
      await expect(reservationCommand(api, orderId, code === 'RESERVATION_NOT_ACTIVE' ? 'release' : 'request', key))
        .rejects.toMatchObject({ code, status, outcomeUnconfirmed: false });
      expect(transport).toHaveBeenCalledOnce();
    });
  it('un successo incompleto o associato ad altro ordine non conferma', async () => {
    const { api, transport } = fixture(jsonResponse({ status: 'RESERVED' }, 201));
    await expect(reservationCommand(api, orderId, 'request', key)).rejects.toMatchObject({ outcomeUnconfirmed: true });
    transport.mockResolvedValue(jsonResponse(attempt()));
    await expect(readReservation(api, '00000000-0000-0000-0000-000000000001', requestId)).rejects.toMatchObject({ kind: 'invalid' });
  });
  it.each(['https://external.invalid/api/production/a', '/api/inventory/a', '/api/production-other/a', '/api/production/%2fa'])(
    'PUT non invia il bearer alla destinazione vietata %s', async path => {
      const { api, transport } = fixture(); await expect(api.put(path, {})).rejects.toThrow('Destinazione API non ammessa');
      expect(transport).not.toHaveBeenCalled();
    });
  it('risposta persa dopo PUT e corpo non JSON lasciano il comando incerto', async () => {
    const { api, transport } = fixture(); transport.mockRejectedValueOnce(new Error('risposta persa dopo commit'));
    await expect(reservationCommand(api, orderId, 'release', requestId)).rejects.toMatchObject({ outcomeUnconfirmed: true });
    transport.mockResolvedValue(new Response('not-json', { status: 200 }));
    await expect(reservationCommand(api, orderId, 'reconcile', requestId)).rejects.toMatchObject({ outcomeUnconfirmed: true });
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it('un MIME non conforme non è una conferma, anche con JSON valido', async () => {
    const { api } = fixture(jsonResponse(attempt(), 201, 'text/html'));
    await expect(reservationCommand(api, orderId, 'request', key)).rejects.toMatchObject({ kind: 'invalid', outcomeUnconfirmed: true });
  });
  it.each(['request', 'release', 'reconcile', 'read'] as const)('timeout effettivo per %s e nessun retry', async operation => {
    vi.useFakeTimers(); const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => {
      const c = new AbortController(); setTimeout(() => c.abort(new DOMException('Timeout', 'TimeoutError')), ms); return c.signal;
    });
    try {
      const { api, transport } = fixture(); transport.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
        options!.signal!.addEventListener('abort', () => reject(options!.signal!.reason), { once: true });
      }));
      const ms = operation === 'read' ? 10000 : operation === 'reconcile' ? 20000 : 15000;
      const pending = operation === 'read' ? readReservation(api, orderId, requestId)
        : reservationCommand(api, orderId, operation, operation === 'request' ? key : requestId);
      const assertion = expect(pending).rejects.toMatchObject({ kind: 'network', outcomeUnconfirmed: operation !== 'read' });
      await vi.advanceTimersByTimeAsync(ms - 1); expect(transport).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(1); await assertion; await vi.advanceTimersByTimeAsync(30000);
      expect(timeout).toHaveBeenCalledWith(ms); expect(transport).toHaveBeenCalledOnce();
    } finally { timeout.mockRestore(); vi.useRealTimers(); }
  });
  it('RESERVATION_IN_USE è un rifiuto certo solo sul rilascio, con requestId e stateUrl', async () => {
    const problem = reservationContract.paths['/api/production/work-orders/{orderId}/material-reservations/{requestId}/release']
      .put.responses['409'].content['application/problem+json'].examples.reservationInUse.value;
    const { api, transport } = fixture(); const answer = (body: unknown) => transport.mockResolvedValueOnce(jsonResponse(body, 409, 'application/problem+json'));
    answer(problem); await expect(reservationCommand(api, orderId, 'release', requestId)).rejects.toMatchObject({ code: 'RESERVATION_IN_USE', outcomeUnconfirmed: false });
    for (const operation of ['request', 'reconcile'] as const) {
      answer(problem); await expect(reservationCommand(api, orderId, operation, requestId)).rejects.toMatchObject({ kind: 'invalid', outcomeUnconfirmed: true });
    }
    for (const field of ['requestId', 'stateUrl']) {
      answer({ ...problem, [field]: undefined }); await expect(reservationCommand(api, orderId, 'release', requestId)).rejects.toMatchObject({ kind: 'invalid', outcomeUnconfirmed: true });
    }
  });
  it('lo scenario release-blocked-by-plan usa il codice e lo stato HTTP riconosciuti', () => {
    const problem = reservationContract.paths['/api/production/work-orders/{orderId}/material-reservations/{requestId}/release']
      .put.responses['409'].content['application/problem+json'].examples.reservationInUse.value;
    const refused = steps(planning, 'release-blocked-by-plan').filter(step => step.expect?.code);
    expect(refused).toHaveLength(2);
    for (const step of refused) expect(step.expect).toMatchObject({ http: problem.status, code: problem.code, attemptStatus: 'RESERVED' });
  });
});
