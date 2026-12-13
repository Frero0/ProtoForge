import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../api/client';
import { jsonResponse } from '../test/productionFixtures';
import { attempt, key, orderId, requestId, reservationDemo } from '../test/reservationFixtures';
import { ReservationWorkflow, readLocal, storageKey } from './workflow';
const origin = 'http://localhost:5173';
function fixture() {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(attempt(), 201));
  const api = createApiClient({ origin, token: () => 'test-only-token', unauthorized: vi.fn(), transport });
  return { transport, workflow: new ReservationWorkflow(api, orderId, localStorage, () => key), api };
}
beforeEach(() => localStorage.clear());
describe('identità durevole e recupero esplicito', () => {
  it('non genera né invia all’apertura; salva prima del trasporto e blocca due invii concorrenti', async () => {
    const { workflow, transport } = fixture(); expect(readLocal(orderId, localStorage)).toEqual({});
    let done!: (value: Response) => void;
    transport.mockImplementation(() => new Promise(resolve => { done = resolve; }));
    const pending = workflow.request();
    expect(readLocal(orderId, localStorage).command).toEqual({ key, state: 'uncertain' });
    await workflow.request(); expect(transport).toHaveBeenCalledOnce();
    done(jsonResponse(attempt(), 201)); await pending;
    expect(readLocal(orderId, localStorage).command).toEqual({ key, state: 'bound', requestId });
  });
  it.each([401, 403, 400, 415, 422, 502, 503, 500])('conserva la chiave dopo %s e non reinvia', async status => {
    const { workflow, transport } = fixture(); transport.mockResolvedValue(jsonResponse({}, status));
    await expect(workflow.request()).rejects.toBeDefined();
    expect(readLocal(orderId, localStorage).command?.key).toBe(key); expect(transport).toHaveBeenCalledOnce();
  });
  it('salvataggio fallito: nessun comando inviato', async () => {
    const { api, transport } = fixture();
    const storage = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: vi.fn() };
    await expect(new ReservationWorkflow(api, orderId, storage).request()).rejects.toThrow('Memoria locale');
    expect(transport).not.toHaveBeenCalled();
  });
  it('dopo rete e nuova istanza riusa la stessa chiave, senza comando al reload', async () => {
    const { workflow, transport, api } = fixture(); transport.mockRejectedValueOnce(new Error('rete'));
    await expect(workflow.request()).rejects.toBeDefined();
    const next = new ReservationWorkflow(api, orderId, localStorage, () => { throw new Error('non generare'); });
    expect(transport).toHaveBeenCalledOnce(); await next.request();
    expect(transport.mock.calls[1][1]?.headers).toMatchObject({ 'Idempotency-Key': key });
  });
  it('409 senza decision conserva la chiave libera, separata dal bloccante anche dopo F5 e sua chiusura', async () => {
    const { workflow, transport, api } = fixture();
    const problem = reservationDemo.examples.productionLocalActiveConflictProblem as { blockingRequestId: string };
    transport.mockResolvedValueOnce(jsonResponse(problem, 409, 'application/problem+json'));
    expect(await workflow.request()).toEqual({ kind: 'blocked', requestId: problem.blockingRequestId });
    expect(readLocal(orderId, localStorage)).toEqual({ command: { key, state: 'available' }, lastRequestId: problem.blockingRequestId });
    const reloaded = new ReservationWorkflow(api, orderId, localStorage);
    const released = attempt('productionReleased'); released.requestId = problem.blockingRequestId;
    released.lastObserved!.requestId = released.requestId;
    transport.mockResolvedValueOnce(jsonResponse(released)); await reloaded.read(released.requestId);
    expect(readLocal(orderId, localStorage).command).toEqual({ key, state: 'available' });
    transport.mockResolvedValueOnce(jsonResponse(attempt(), 201)); await reloaded.request();
    expect(transport.mock.calls[2][1]?.headers).toMatchObject({ 'Idempotency-Key': key });
  });
  it.each(['productionReleased', 'productionRejected'])('scarta solo la chiave legata al tentativo terminale %s', async name => {
    const { workflow, transport } = fixture(); await workflow.request();
    transport.mockResolvedValue(jsonResponse(attempt(name))); await workflow.read(requestId);
    expect(readLocal(orderId, localStorage).command).toBeUndefined();
    expect(readLocal(orderId, localStorage).lastRequestId).toBe(requestId);
  });
  it('rilegge prima del comando noto e non riconcilia uno stato già finale', async () => {
    const { workflow, transport } = fixture(); await workflow.request();
    transport.mockResolvedValue(jsonResponse(attempt('productionReleased')));
    await workflow.reconcile(requestId); expect(transport.mock.calls[1][1]?.method).toBe('GET'); expect(transport).toHaveBeenCalledTimes(2);
  });
  it('con requestId incerto il POST ripetuto rilegge senza nuova riserva', async () => {
    const { workflow, transport } = fixture(); transport.mockResolvedValue(jsonResponse(attempt('productionUnknown'), 202));
    await workflow.request(); transport.mockResolvedValue(jsonResponse(attempt('productionUnknown'))); await workflow.request();
    expect(transport.mock.calls[1][1]?.method).toBe('GET');
  });
  it('un record locale corrotto non viene cancellato né aggirato', async () => {
    const { workflow, transport } = fixture(); localStorage.setItem(storageKey(orderId), '{bad');
    await expect(workflow.request()).rejects.toThrow('Memoria locale'); expect(transport).not.toHaveBeenCalled();
  });
  it('IDEMPOTENCY_KEY_REUSED scarta la chiave solo dopo un Problem valido, senza nuovo invio', async () => {
    const { workflow, transport } = fixture();
    transport.mockResolvedValue(jsonResponse({ type: 'about:blank', title: 'Chiave usata', status: 409, code: 'IDEMPOTENCY_KEY_REUSED', requestId,
      stateUrl: '/api/production/state' }, 409, 'application/problem+json'));
    await expect(workflow.request()).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
    expect(readLocal(orderId, localStorage).command).toBeUndefined(); expect(transport).toHaveBeenCalledOnce();
  });
  it('un vecchio tentativo terminale non scarta la chiave legata a quello nuovo', async () => {
    const { workflow, transport } = fixture(); await workflow.request();
    const older = attempt('productionReleased'); older.requestId = '00000000-0000-0000-0000-000000000001';
    older.lastObserved!.requestId = older.requestId; transport.mockResolvedValue(jsonResponse(older));
    await workflow.read(older.requestId); expect(readLocal(orderId, localStorage).command?.requestId).toBe(requestId);
  });
  it('RELEASE_PENDING viene recuperato con GET e POST reconcile, mai con nuova richiesta', async () => {
    const { workflow, transport } = fixture();
    transport.mockResolvedValueOnce(jsonResponse(attempt('productionReleasePending')))
      .mockResolvedValueOnce(jsonResponse(attempt('productionReleased')));
    await workflow.reconcile(requestId);
    expect(transport.mock.calls.map(([, options]) => options?.method)).toEqual(['GET', 'POST']);
    expect(String(transport.mock.calls[1][0])).toContain(`${requestId}/reconcile`);
  });
  it('un 503 con riferimento locale valido conserva requestId e impone GET prima di ripetere', async () => {
    const { workflow, transport } = fixture();
    transport.mockResolvedValueOnce(jsonResponse({ type: 'about:blank', title: 'Database indisponibile', status: 503, code: 'DATABASE_UNAVAILABLE', requestId,
      stateUrl: `/api/production/work-orders/${orderId}/material-reservations/${requestId}` }, 503, 'application/problem+json'));
    await expect(workflow.request()).rejects.toMatchObject({ outcomeUnconfirmed: true });
    expect(readLocal(orderId, localStorage).command).toEqual({ key, state: 'bound', requestId });
    transport.mockResolvedValueOnce(jsonResponse(attempt('productionUnknown'))); await workflow.request();
    expect(transport.mock.calls.map(([, options]) => options?.method)).toEqual(['POST', 'GET']);
  });
  it('dopo chiusura genera una chiave diversa solo sul nuovo comando esplicito', async () => {
    const { api, transport } = fixture(); const nextKey = '00000000-0000-0000-0000-000000000001';
    const uuid = vi.fn().mockReturnValueOnce(key).mockReturnValueOnce(nextKey);
    const workflow = new ReservationWorkflow(api, orderId, localStorage, uuid); await workflow.request();
    transport.mockResolvedValueOnce(jsonResponse(attempt('productionReleased'))); await workflow.read(requestId);
    expect(uuid).toHaveBeenCalledOnce();
    const next = attempt(); next.requestId = '00000000-0000-0000-0000-000000000002'; next.lastObserved!.requestId = next.requestId;
    transport.mockResolvedValueOnce(jsonResponse(next, 201)); await workflow.request(); expect(uuid).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[2][1]?.headers).toMatchObject({ 'Idempotency-Key': nextKey });
  });
});
