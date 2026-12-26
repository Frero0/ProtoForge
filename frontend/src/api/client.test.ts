import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
const origin = 'http://localhost:5173';
function fixture(response = new Response('{"service":"production"}', { status: 200 })) {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response);
  const unauthorized = vi.fn().mockResolvedValue(undefined);
  return { transport, unauthorized, client: createApiClient({ origin,
    token: () => 'test-only-token', unauthorized, transport }) };
}
describe('client HTTP: destinazione e bearer', () => {
  it('invia il bearer soltanto alla API propria e vieta redirect del trasporto', async () => {
    const { client, transport } = fixture();
    await expect(client.get('/api/production/diagnostics')).resolves.toEqual({ data: { service: 'production' }, status: 200 });
    expect(transport).toHaveBeenCalledWith(`${origin}/api/production/diagnostics`, expect.objectContaining({
      headers: { Accept: 'application/json', Authorization: 'Bearer test-only-token' }, redirect: 'error', credentials: 'omit', cache: 'no-store',
    }));
  });
  it.each(['https://external.invalid/api/production/diagnostics', '//external.invalid/api/production/a',
    '/api/inventory/a', '/api/production', '/api/production-other/a', '/api/production/../inventory/a',
    '/api/production/%2f..%2finventory', 'http://name:password@localhost:5173/api/production/a',
    'http://localhost:8180/realms/protoforge-local'])('non invia credenziali a %s', async path => {
    const { client, transport } = fixture(); await expect(client.get(path)).rejects.toThrow('Destinazione API non ammessa');
    expect(transport).not.toHaveBeenCalled();
  });
  it('senza token termina la sessione senza effettuare richieste', async () => {
    const { transport, unauthorized } = fixture();
    const client = createApiClient({ origin, token: () => undefined, unauthorized, transport });
    await expect(client.get('/api/production/diagnostics')).rejects.toMatchObject({ kind: 'unauthorized' });
    expect(transport).not.toHaveBeenCalled(); expect(unauthorized).toHaveBeenCalledOnce();
  });
});
describe('client HTTP: errori distinti e recupero', () => {
  it.each([[401, 'unauthorized'], [403, 'forbidden'], [404, 'client'], [422, 'client'], [500, 'server'], [503, 'server']])('classifica %s come %s', async (status, kind) => {
    const { client, unauthorized } = fixture(new Response('{}', { status: Number(status) }));
    await expect(client.get('/api/production/diagnostics')).rejects.toMatchObject({ kind, status });
    expect(unauthorized).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  });
  it('classifica il proxy irraggiungibile senza terminare la sessione', async () => {
    const { client, unauthorized } = fixture(new Response('{}', { status: 502, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } }));
    await expect(client.get('/api/production/diagnostics')).rejects.toMatchObject({ kind: 'proxy' });
    expect(unauthorized).not.toHaveBeenCalled();
  });
  it('non espone il dettaglio di un errore di rete', async () => {
    const { client, transport } = fixture(); transport.mockRejectedValue(new Error('dettaglio tecnico riservato'));
    await expect(client.get('/api/production/diagnostics')).rejects.toMatchObject({ kind: 'network', message: 'network' });
  });
  it('classifica il timeout di 10 s come rete senza terminare la sessione', async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(milliseconds => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), milliseconds);
      return controller.signal;
    });
    try {
      const { client, transport, unauthorized } = fixture();
      transport.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
        const signal = options!.signal!;
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      }));
      const failure = expect(client.get('/api/production/diagnostics')).rejects.toMatchObject({ kind: 'network' });
      await vi.advanceTimersByTimeAsync(10000);
      await failure;
      expect(timeout).toHaveBeenCalledWith(10000);
      expect(unauthorized).not.toHaveBeenCalled();
    } finally { timeout.mockRestore(); vi.useRealTimers(); }
  });
  it('gestisce JSON inatteso senza mostrare il corpo', async () => {
    const { client } = fixture(new Response('body non JSON', { status: 200 }));
    await expect(client.get('/api/production/diagnostics')).rejects.toMatchObject({ kind: 'invalid' });
  });
  it('riconosce una richiesta annullata senza presentarla come errore di rete', async () => {
    const { client, transport } = fixture(); transport.mockRejectedValue(new DOMException('abort', 'AbortError'));
    const controller = new AbortController(); controller.abort();
    await expect(client.get('/api/production/diagnostics', controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
describe('token in attesa di un rinnovo', () => {
  const client = (token: Promise<string | undefined>) => { const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 200 })); const unauthorized = vi.fn().mockResolvedValue(undefined);
    return { transport, unauthorized, api: createApiClient({ origin, token: () => token, unauthorized, transport }) }; };
  it('invia una volta sola, dopo il rinnovo e con il token nuovo', async () => {
    let renewed!: (token: string) => void; const { transport, api } = client(new Promise(resolve => { renewed = resolve; })); const sent = api.post('/api/production/prova', {});
    await Promise.resolve(); expect(transport).not.toHaveBeenCalled(); renewed('nuovo'); await sent; expect(transport).toHaveBeenCalledOnce(); expect(new Headers(transport.mock.calls[0][1]?.headers).get('Authorization')).toBe('Bearer nuovo');
  });
  it('se il rinnovo fallisce non invia nulla', async () => {
    const { transport, unauthorized, api } = client(Promise.resolve(undefined)); await expect(api.post('/api/production/prova', {})).rejects.toMatchObject({ kind: 'unauthorized', status: undefined }); expect(transport).not.toHaveBeenCalled(); expect(unauthorized).toHaveBeenCalledOnce();
  });
});
