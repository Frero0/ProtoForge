export type ApiErrorKind = 'network' | 'unauthorized' | 'forbidden' | 'client' | 'server' | 'proxy' | 'invalid';
export class ApiError extends Error {
  constructor(public kind: ApiErrorKind, public status?: number) { super(kind); this.name = 'ApiError'; }
}
export const errorMessages: Record<ApiErrorKind, string> = {
  network: 'Connessione non riuscita. Controlla la rete e riprova.',
  unauthorized: 'Sessione terminata. Accedi di nuovo per continuare.',
  forbidden: 'Accesso negato. Il tuo account non ha il ruolo richiesto.',
  client: 'La richiesta non è stata accettata dal servizio.',
  server: 'Produzione ha incontrato un problema. Riprova tra poco.',
  proxy: 'Produzione non è raggiungibile. Verifica che il servizio sia avviato e riprova.',
  invalid: 'Il servizio ha restituito una risposta inattesa.',
};

export function createApiClient({ origin, token, unauthorized, transport = fetch }: {
  origin: string; token: () => string | undefined; unauthorized: () => Promise<void>; transport?: typeof fetch;
}) {
  return {
    async get(path: string, signal?: AbortSignal): Promise<unknown> {
      const url = new URL(path, origin);
      if (url.origin !== origin || !url.pathname.startsWith('/api/production/')
        || url.username || url.password || /%2f|%5c/i.test(url.pathname)) {
        throw new Error('Destinazione API non ammessa');
      }
      const accessToken = token();
      if (!accessToken) { await unauthorized(); throw new ApiError('unauthorized', 401); }
      let response: Response;
      try {
        response = await transport(url.href, { method: 'GET',
          headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
          redirect: 'error', credentials: 'omit', cache: 'no-store',
          signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000) });
      } catch {
        if (signal?.aborted) throw new DOMException('Richiesta annullata', 'AbortError');
        throw new ApiError('network');
      }
      if (response.status === 401) { await unauthorized(); throw new ApiError('unauthorized', 401); }
      if (response.status === 403) throw new ApiError('forbidden', 403);
      if (response.headers.get('X-ProtoForge-Proxy-Error') === 'unavailable') throw new ApiError('proxy', response.status);
      if (response.status >= 500) throw new ApiError('server', response.status);
      if (!response.ok) throw new ApiError('client', response.status);
      try { return await response.json(); } catch { throw new ApiError('invalid', response.status); }
    },
  };
}
