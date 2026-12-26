import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient, errorMessage, maintenance, production, quality, type ApiErrorKind, type ApiService } from './client';
import { createWorkOrder } from './workOrders';
import { demo } from '../test/productionFixtures';
function fixture(service: ApiService, response = new Response('{}', { status: 200 })) {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response);
  const unauthorized = vi.fn().mockResolvedValue(undefined);
  return { transport, unauthorized, api: createApiClient({ origin: 'http://localhost:5173', token: () => 'test-only-token', unauthorized, transport, service }) };
}
describe('un client per servizio', () => {
  it.each([[production, '/api/production/resources'], [quality, '/api/quality/lots'], [maintenance, '/api/maintenance/machines']])('$name chiama il proprio percorso', async (service, path) => {
    const { api, transport } = fixture(service); await api.get(path);
    expect(transport).toHaveBeenCalledWith(`http://localhost:5173${path}`, expect.objectContaining({
      headers: { Accept: 'application/json', Authorization: 'Bearer test-only-token' }, redirect: 'error', credentials: 'omit' }));
  });
  it.each([[production, '/api/quality/lots'], [quality, '/api/production/resources'], [quality, '/api/quality'], [quality, '/api/quality-other/a'],
    [quality, '/api/quality/../production/resources'], [quality, '/api/quality/%2e%2e/a'], [quality, 'https://external.invalid/api/quality/lots'], [production, '/api/maintenance/machines'], [quality, '/api/maintenance/machines'], [maintenance, '/api/production/machine-stoppages'],
    [maintenance, '/api/quality/lots'], [maintenance, '/api/maintenance'], [maintenance, '/api/maintenance-other/a'], [maintenance, '/api/maintenance/../production/resources'], [maintenance, '/api/maintenance/%2e%2e/a']])(
    '$name rifiuta %s prima dell’invio, in lettura e in scrittura', async (service, path) => {
      const { api, transport } = fixture(service);
      for (const call of [api.get(path), api.put(path, {}), api.post(path, {})]) await expect(call).rejects.toThrow('Destinazione API non ammessa');
      expect(transport).not.toHaveBeenCalled();
    });
});
describe('esito dei comandi dopo un guasto', () => {
  const proxy = () => new Response('', { status: 502, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } });
  it.each([['5xx', () => new Response('{}', { status: 500 })], ['proxy', proxy]])('%s è incerto solo per i comandi rileggibili', async (_name, response) => {
    const { api, transport } = fixture(quality); transport.mockImplementation(() => Promise.resolve(response()));
    await expect(api.put('/api/quality/a', {}, undefined, { recoverableCommand: true })).rejects.toMatchObject({ outcomeUnconfirmed: true });
    await expect(api.put('/api/quality/a', {})).rejects.toMatchObject({ outcomeUnconfirmed: false });
    await expect(api.get('/api/quality/a')).rejects.toMatchObject({ outcomeUnconfirmed: false });
  });
  it('la creazione della commessa resta come prima: 5xx e proxy non sono incerti, la rete sì', async () => {
    const { api, transport } = fixture(production);
    transport.mockResolvedValueOnce(new Response('{}', { status: 500 })).mockResolvedValueOnce(proxy()).mockRejectedValueOnce(new TypeError('rete'));
    for (const expected of [{ kind: 'server', outcomeUnconfirmed: false }, { kind: 'proxy', outcomeUnconfirmed: false }, { kind: 'network', outcomeUnconfirmed: true }]) {
      await expect(createWorkOrder(api, demo.examples.create)).rejects.toMatchObject(expected);
    }
  });
  it('distingue il tempo scaduto dalla connessione assente', async () => {
    const { api, transport } = fixture(quality);
    transport.mockRejectedValueOnce(new DOMException('Timeout', 'TimeoutError')).mockRejectedValueOnce(new TypeError('rete'));
    await expect(api.get('/api/quality/lots')).rejects.toMatchObject({ kind: 'network', timedOut: true });
    await expect(api.get('/api/quality/lots')).rejects.toMatchObject({ kind: 'network', timedOut: false });
  });
});
describe('messaggi con il nome del servizio', () => {
  const kinds: ApiErrorKind[] = ['network', 'server', 'proxy', 'invalid', 'client'];
  it.each(kinds)('%s nomina soltanto il servizio giusto', kind => {
    expect(errorMessage(new ApiError(kind), 'Qualità')).toContain('Qualità'); expect(errorMessage(new ApiError(kind), 'Qualità')).not.toContain('Produzione');
    expect(errorMessage(new ApiError(kind), 'Produzione')).toContain('Produzione');
    expect(errorMessage(new ApiError(kind), 'Manutenzione')).toContain('Manutenzione'); expect(errorMessage(new ApiError(kind), 'Manutenzione')).not.toMatch(/Produzione|Qualità/);
  });
  it('proxy, rete, tempo scaduto, 5xx e risposta non valida hanno testi diversi', () => {
    const texts = [new ApiError('proxy'), new ApiError('network'), new ApiError('network', undefined, { timedOut: true }), new ApiError('server'), new ApiError('invalid')]
      .map(error => errorMessage(error, 'Qualità'));
    expect(new Set(texts).size).toBe(5);
  });
});
describe('If-Match', () => {
  it.each([[0, '"0"'], [1, '"1"'], [10, '"10"'], [Number.MAX_SAFE_INTEGER, '"9007199254740991"']])('la versione %s diventa %s, senza altre intestazioni', async (ifMatch, header) => {
    const { api, transport } = fixture(production); await api.put('/api/production/a', {}, undefined, { ifMatch });
    expect(transport.mock.calls[0][1]!.headers).toEqual({ Accept: 'application/json', Authorization: 'Bearer test-only-token', 'Content-Type': 'application/json', 'If-Match': header });
  });
  it('senza versione l’intestazione non c’è, in lettura e in scrittura', async () => {
    const { api, transport } = fixture(production); transport.mockImplementation(() => Promise.resolve(new Response('{}'))); await api.get('/api/production/a'); await api.put('/api/production/a', {}); await api.post('/api/production/a', {}, undefined, { recoverableCommand: true });
    for (const [, options] of transport.mock.calls) expect(options!.headers).not.toHaveProperty('If-Match');
  });
  it.each([-1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1])('una versione non valida (%s) è un errore locale: nessun invio, nessun esito incerto', async ifMatch => {
    const { api, transport } = fixture(production); await expect(api.put('/api/production/a', {}, undefined, { ifMatch })).rejects.toThrow('Versione non valida'); expect(transport).not.toHaveBeenCalled();
  });
});
