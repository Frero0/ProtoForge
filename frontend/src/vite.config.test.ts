import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProxyOptions } from 'vite';
import config from '../vite.config';
const proxy = (config as { server: { proxy: Record<string, ProxyOptions> } }).server.proxy;
function target(path: string) {
  return Object.entries(proxy).filter(([pattern]) => new RegExp(pattern).test(path)).map(([, options]) => options.target);
}
describe('proxy di sviluppo', () => {
  it.each([['/api/production/resources', 'http://127.0.0.1:8080'], ['/api/quality/lots', 'http://127.0.0.1:8082'], ['/api/maintenance/machines', 'http://127.0.0.1:8083'],
    ['/api/production/machine-stoppages', 'http://127.0.0.1:8080']])(
    'inoltra %s soltanto a %s', (path, expected) => expect(target(path)).toEqual([expected]));
  it.each(['/api/inventory/stock', '/api/quality', '/api/production-other/a', '/qualita', '/x/api/quality/lots', '/api/maintenance', '/api/maintenance-other/a', '/manutenzione', '/x/api/maintenance/machines'])(
    'non inoltra %s', path => expect(target(path)).toEqual([]));
  it.each([['^/api/production/', 'PRODUCTION_UNAVAILABLE'], ['^/api/quality/', 'QUALITY_UNAVAILABLE'], ['^/api/maintenance/', 'MAINTENANCE_UNAVAILABLE']])(
    'per %s segnala il servizio spento con 502 e intestazione', (pattern, code) => {
      let fail!: (error: Error, request: unknown, response: unknown) => void;
      const server = { on: (_event: string, listener: typeof fail) => { fail = listener; } };
      proxy[pattern].configure!(server as unknown as Parameters<NonNullable<ProxyOptions['configure']>>[0], proxy[pattern]);
      const response = { headersSent: false, writeHead: vi.fn(), end: vi.fn() }; fail(new Error('spento'), {}, response);
      expect(response.writeHead).toHaveBeenCalledWith(502, expect.objectContaining({ 'X-ProtoForge-Proxy-Error': 'unavailable' }));
      expect(response.end).toHaveBeenCalledWith(JSON.stringify({ code }));
    });
});
describe('cartelle leggibili', () => {
  const allowed = async () => { vi.resetModules(); return ((await import('../vite.config')).default as { server: { fs?: object } }).server.fs; };
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  it('nei test aggiunge soltanto contracts/', async () => expect(await allowed()).toEqual({ allow: ['.', '../contracts'] }));
  it('fuori dai test lascia la regola predefinita di Vite', async () => { vi.stubEnv('VITEST', undefined); expect(await allowed()).toBeUndefined(); });
});
