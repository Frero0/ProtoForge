import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
import { createWorkOrder, readWorkOrder } from './workOrders';
import { demo, jsonResponse, problemResponse } from '../test/productionFixtures';
const origin = 'http://localhost:5173';
function fixture(response: Response) {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response);
  const unauthorized = vi.fn().mockResolvedValue(undefined);
  return { transport, unauthorized, client: createApiClient({ origin, token: () => 'test-only-token', unauthorized, transport }) };
}
describe('POST JSON e interpretazione del contratto', () => {
  it('crea soltanto con 201 valido e mantiene status reale e JSON senza campi aggiunti', async () => {
    const { client, transport } = fixture(jsonResponse(demo.examples.createdResponse, 201));
    await expect(createWorkOrder(client, demo.examples.create)).resolves.toEqual({ order: demo.examples.createdResponse, status: 201 });
    expect(transport).toHaveBeenCalledOnce();
    expect(transport).toHaveBeenCalledWith(`${origin}/api/production/work-orders`, expect.objectContaining({ method: 'POST',
      body: JSON.stringify(demo.examples.create), headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer test-only-token' },
      redirect: 'error', credentials: 'omit', cache: 'no-store' }));
  });
  it('legge per ID e restituisce lo snapshot ricevuto', async () => {
    const { client } = fixture(jsonResponse(demo.examples.createdResponse));
    await expect(readWorkOrder(client, demo.examples.createdResponse.id)).resolves.toEqual({ order: demo.examples.createdResponse, status: 200 });
  });
  it('blocca un UUID malformato senza passarlo al trasporto', async () => {
    const { client, transport } = fixture(jsonResponse({}));
    await expect(readWorkOrder(client, 'non-uuid')).rejects.toThrow('ID non valido'); expect(transport).not.toHaveBeenCalled();
  });
  it('non mostra lo snapshot di un ID diverso da quello richiesto', async () => {
    const { client } = fixture(jsonResponse(demo.examples.createdResponse));
    await expect(readWorkOrder(client, '00000000-0000-0000-0000-000000000001')).rejects.toMatchObject({ kind: 'invalid', status: 200 });
  });
  it.each([400, 401, 403, 404, 409, 415, 422, 502, 503])('preserva lo status reale %i, senza retry del POST', async status => {
    const { client, transport, unauthorized } = fixture(problemResponse(status));
    await expect(createWorkOrder(client, demo.examples.create)).rejects.toMatchObject({ status, outcomeUnconfirmed: false });
    expect(transport).toHaveBeenCalledOnce(); expect(unauthorized).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  });
  it('espone code e status del Problem senza sostituire lo status HTTP', async () => {
    const { client } = fixture(jsonResponse({ code: 'ORDER_CODE_CONFLICT', status: 400, detail: 'dettaglio riservato' }, 409, 'application/problem+json; charset=UTF-8'));
    await expect(client.post('/api/production/work-orders', demo.examples.create)).rejects.toMatchObject({
      kind: 'client', status: 409, code: 'ORDER_CODE_CONFLICT', problemStatus: 400, message: 'client' });
  });
  it.each(['corpo non JSON', '{"status":"503","code":7}'])('gestisce un Problem inatteso mantenendo lo status: %s', body => {
    const { client } = fixture(new Response(body, { status: 503, headers: { 'Content-Type': 'application/problem+json' } }));
    return expect(client.post('/api/production/work-orders', demo.examples.create)).rejects.toMatchObject({ kind: 'server', status: 503, code: undefined, problemStatus: undefined });
  });
  it.each([200, 202, 204])('non conferma una creazione con status inatteso %i', async status => {
    const response = status === 204 ? new Response(null, { status }) : jsonResponse(demo.examples.createdResponse, status);
    const { client } = fixture(response);
    await expect(createWorkOrder(client, demo.examples.create)).rejects.toMatchObject({ kind: 'invalid', status, outcomeUnconfirmed: true });
  });
  it('una risposta 201 incompleta non è una conferma utilizzabile', async () => {
    const { client } = fixture(jsonResponse({ id: demo.examples.createdResponse.id }, 201));
    await expect(createWorkOrder(client, demo.examples.create)).rejects.toMatchObject({ kind: 'invalid', status: 201, outcomeUnconfirmed: true });
  });
  it('rete interrotta dopo POST ha esito non confermato, senza dettagli riservati o retry', async () => {
    const { client, transport, unauthorized } = fixture(jsonResponse({})); transport.mockRejectedValue(new Error('dettaglio riservato'));
    await expect(createWorkOrder(client, demo.examples.create)).rejects.toMatchObject({ kind: 'network', status: undefined, outcomeUnconfirmed: true, message: 'network' });
    expect(transport).toHaveBeenCalledOnce(); expect(unauthorized).not.toHaveBeenCalled();
  });
  it('il timeout del POST non genera un secondo invio o un 401', async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => {
      const controller = new AbortController(); setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), ms); return controller.signal;
    });
    try {
      const { client, transport, unauthorized } = fixture(jsonResponse({}));
      transport.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
        options!.signal!.addEventListener('abort', () => reject(new DOMException('Timeout', 'TimeoutError')), { once: true });
      }));
      const result = expect(createWorkOrder(client, demo.examples.create)).rejects.toMatchObject({ kind: 'network', outcomeUnconfirmed: true });
      await vi.advanceTimersByTimeAsync(10000); await result; await vi.advanceTimersByTimeAsync(20000);
      expect(transport).toHaveBeenCalledOnce(); expect(unauthorized).not.toHaveBeenCalled();
    } finally { timeout.mockRestore(); vi.useRealTimers(); }
  });
  it.each(['https://external.invalid/api/production/a', '//external.invalid/api/production/a', '/api/inventory/a', '/api/production-other/a',
    '/api/production/%2fa', '/api/production/%255ca', '/api/production/../inventory/a', '/api/production/\\a'])('POST non invia il bearer alla destinazione vietata %s', async path => {
      const { client, transport } = fixture(jsonResponse({}));
      await expect(client.post(path, demo.examples.create)).rejects.toThrow('Destinazione API non ammessa'); expect(transport).not.toHaveBeenCalled();
    });
  it('senza token non inventa un HTTP 401 e non invia la richiesta', async () => {
    const transport = vi.fn(); const unauthorized = vi.fn().mockResolvedValue(undefined);
    const client = createApiClient({ origin, token: () => undefined, unauthorized, transport });
    await expect(client.post('/api/production/work-orders', demo.examples.create)).rejects.toMatchObject({ kind: 'unauthorized', status: undefined, outcomeUnconfirmed: false });
    expect(transport).not.toHaveBeenCalled(); expect(unauthorized).toHaveBeenCalledOnce();
  });
});
