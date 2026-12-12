export type ApiErrorKind = 'network' | 'unauthorized' | 'forbidden' | 'client' | 'server' | 'proxy' | 'invalid';
export interface ApiErrorDetails { code?: string; problemStatus?: number; outcomeUnconfirmed?: boolean }
export class ApiError extends Error {
  readonly code?: string;
  readonly problemStatus?: number;
  readonly outcomeUnconfirmed: boolean;
  constructor(public kind: ApiErrorKind, public status?: number, details: ApiErrorDetails = {}) {
    super(kind); this.name = 'ApiError';
    this.code = details.code; this.problemStatus = details.problemStatus;
    this.outcomeUnconfirmed = details.outcomeUnconfirmed ?? false;
  }
}
export interface ApiResponse { data: unknown; status: number }
export const errorMessages: Record<ApiErrorKind, string> = {
  network: 'Connessione non riuscita. Controlla la rete e riprova.',
  unauthorized: 'Sessione terminata. Accedi di nuovo per continuare.',
  forbidden: 'Accesso negato. Il tuo account non ha il ruolo richiesto.',
  client: 'La richiesta non è stata accettata dal servizio.',
  server: 'Produzione ha incontrato un problema. Riprova tra poco.',
  proxy: 'Produzione non è raggiungibile. Verifica che il servizio sia avviato e riprova.',
  invalid: 'Il servizio ha restituito una risposta inattesa.',
};

async function problemDetails(response: Response): Promise<ApiErrorDetails> {
  if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/problem+json') return {};
  try {
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object') return {};
    return {
      code: 'code' in body && typeof body.code === 'string' ? body.code : undefined,
      problemStatus: 'status' in body && Number.isInteger(body.status) ? body.status as number : undefined,
    };
  } catch { return {}; }
}

export function createApiClient({ origin, token, unauthorized, transport = fetch }: {
  origin: string; token: () => string | undefined; unauthorized: () => Promise<void>; transport?: typeof fetch;
}) {
  async function request(method: 'GET' | 'POST', path: string, body?: unknown, signal?: AbortSignal): Promise<ApiResponse> {
    const url = new URL(path, origin);
    if (url.origin !== origin || !url.pathname.startsWith('/api/production/')
      || url.username || url.password || url.hash || /[%\\]/.test(url.pathname) || path.includes('\\')) {
      throw new Error('Destinazione API non ammessa');
    }
    const accessToken = token();
    if (!accessToken) { await unauthorized(); throw new ApiError('unauthorized'); }
    // Serializzare prima dell'invio: un errore locale non è un esito di rete incerto.
    const json = method === 'POST' ? JSON.stringify(body) : undefined;
    let response: Response;
    try {
      response = await transport(url.href, { method,
        headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}`,
          ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
        ...(method === 'POST' ? { body: json } : {}),
        redirect: 'error', credentials: 'omit', cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000) });
    } catch {
      if (method === 'GET' && signal?.aborted) throw new DOMException('Richiesta annullata', 'AbortError');
      throw new ApiError('network', undefined, { outcomeUnconfirmed: method === 'POST' });
    }
    if (response.status === 401) { await unauthorized(); throw new ApiError('unauthorized', 401); }
    if (response.status === 403) throw new ApiError('forbidden', 403);
    if (response.headers.get('X-ProtoForge-Proxy-Error') === 'unavailable') throw new ApiError('proxy', response.status);
    if (!response.ok) {
      const details = await problemDetails(response);
      throw new ApiError(response.status >= 500 ? 'server' : 'client', response.status, details);
    }
    try { return { data: await response.json(), status: response.status }; }
    catch { throw new ApiError('invalid', response.status, { outcomeUnconfirmed: method === 'POST' }); }
  }
  return {
    get: (path: string, signal?: AbortSignal) => request('GET', path, undefined, signal),
    post: (path: string, body: unknown, signal?: AbortSignal) => request('POST', path, body, signal),
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
