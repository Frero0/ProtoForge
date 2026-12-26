export type ApiErrorKind = 'network' | 'unauthorized' | 'forbidden' | 'client' | 'server' | 'proxy' | 'invalid';
export type ServiceName = 'Produzione' | 'Qualità' | 'Manutenzione';
export interface ApiService { name: ServiceName; prefix: string }
export const production: ApiService = { name: 'Produzione', prefix: '/api/production/' };
export const quality: ApiService = { name: 'Qualità', prefix: '/api/quality/' };
export const maintenance: ApiService = { name: 'Manutenzione', prefix: '/api/maintenance/' };
export interface ApiErrorDetails { code?: string; timedOut?: boolean; problemStatus?: number; outcomeUnconfirmed?: boolean;
  /** Comando mai partito: mancava una sessione valida. */
  unsent?: boolean;
  requestId?: string; blockingRequestId?: string; decision?: unknown; problem?: unknown }
export class ApiError extends Error {
  readonly code?: string;
  readonly problemStatus?: number;
  readonly outcomeUnconfirmed: boolean;
  readonly timedOut: boolean;
  readonly unsent: boolean;
  readonly requestId?: string;
  readonly blockingRequestId?: string;
  readonly decision?: unknown;
  readonly problem?: unknown;
  constructor(public kind: ApiErrorKind, public status?: number, details: ApiErrorDetails = {}) {
    super(kind); this.name = 'ApiError';
    this.code = details.code; this.problemStatus = details.problemStatus;
    this.outcomeUnconfirmed = details.outcomeUnconfirmed ?? false; this.timedOut = details.timedOut ?? false; this.unsent = details.unsent ?? false;
    this.requestId = details.requestId; this.blockingRequestId = details.blockingRequestId;
    this.decision = details.decision; this.problem = details.problem;
  }
}
export interface ApiResponse { data: unknown; status: number }
export interface RequestOptions { timeoutMs?: number; idempotencyKey?: string; expectJson?: boolean;
  /** Versione che la persona ha visto: solo assegnazione e completamento di una lavorazione la inviano. */
  ifMatch?: number;
  /** Comando di cui si può rileggere lo stato: dopo un 5xx o un errore del proxy l'esito è incerto. */
  recoverableCommand?: boolean }
export function errorMessage(error: Pick<ApiError, 'kind' | 'timedOut'> & { unsent?: boolean }, service: ServiceName): string {
  switch (error.kind) {
    case 'network': return error.timedOut ? `${service} non ha risposto entro il tempo previsto. Riprova tra poco.`
      : `Connessione a ${service} non riuscita. Controlla la rete e riprova.`;
    case 'unauthorized': return error.unsent ? 'Il comando non è stato inviato.' : 'Sessione terminata. Accedi di nuovo per continuare.';
    case 'forbidden': return 'Accesso negato. Il tuo account non ha il ruolo richiesto.';
    case 'client': return `La richiesta non è stata accettata da ${service}.`;
    case 'server': return `${service} ha incontrato un problema. Riprova tra poco.`;
    case 'proxy': return `${service} non è raggiungibile. Verifica che il servizio sia avviato e riprova.`;
    case 'invalid': return `${service} ha restituito una risposta inattesa.`;
  }
}

async function problemDetails(response: Response): Promise<ApiErrorDetails> {
  if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/problem+json') return {};
  try {
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object') return {};
    return {
      code: 'code' in body && typeof body.code === 'string' ? body.code : undefined,
      problemStatus: 'status' in body && Number.isInteger(body.status) ? body.status as number : undefined,
      requestId: 'requestId' in body && typeof body.requestId === 'string' ? body.requestId : undefined,
      blockingRequestId: 'blockingRequestId' in body && typeof body.blockingRequestId === 'string' ? body.blockingRequestId : undefined,
      decision: 'decision' in body ? body.decision : undefined, problem: body,
    };
  } catch { return {}; }
}

/** Un solo intero fra virgolette doppie, senza zeri iniziali. */
function versionTag(version: number): string {
  if (!Number.isSafeInteger(version) || version < 0) throw new Error('Versione non valida');
  return `"${version}"`;
}
export function createApiClient({ origin, token, unauthorized, transport = fetch, service = production }: {
  origin: string; token: () => string | undefined | Promise<string | undefined>; unauthorized: () => Promise<void>; transport?: typeof fetch; service?: ApiService;
}) {
  async function request(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, signal?: AbortSignal, options: RequestOptions = {}): Promise<ApiResponse> {
    const url = new URL(path, origin);
    if (url.origin !== origin || !url.pathname.startsWith(service.prefix)
      || url.username || url.password || url.hash || /[%\\]/.test(url.pathname) || path.includes('\\')) {
      throw new Error('Destinazione API non ammessa');
    }
    // Con un token valido si invia subito; si attende solo un rinnovo in corso.
    const available = token(); const accessToken = available instanceof Promise ? await available : available;
    const write = method !== 'GET';
    if (!accessToken) { await unauthorized(); throw new ApiError('unauthorized', undefined, { unsent: write }); }
    // Serializzare prima dell'invio: un errore locale non è un esito di rete incerto.
    const json = write ? JSON.stringify(body) : undefined;
    const ifMatch = options.ifMatch === undefined ? undefined : versionTag(options.ifMatch);
    let response: Response;
    try {
      response = await transport(url.href, { method,
        headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}`,
          ...(write ? { 'Content-Type': 'application/json' } : {}),
          ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
          ...(ifMatch === undefined ? {} : { 'If-Match': ifMatch }) },
        ...(write ? { body: json } : {}),
        redirect: 'error', credentials: 'omit', cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(options.timeoutMs ?? 10000)]) : AbortSignal.timeout(options.timeoutMs ?? 10000) });
    } catch (error) {
      if (method === 'GET' && signal?.aborted) throw new DOMException('Richiesta annullata', 'AbortError');
      throw new ApiError('network', undefined, { outcomeUnconfirmed: write,
        timedOut: error instanceof DOMException && error.name === 'TimeoutError' });
    }
    if (method === 'GET' && signal?.aborted) throw new DOMException('Richiesta annullata', 'AbortError');
    if (response.status === 401) { await unauthorized(); throw new ApiError('unauthorized', 401); }
    if (response.status === 403) throw new ApiError('forbidden', 403);
    if (response.headers.get('X-ProtoForge-Proxy-Error') === 'unavailable') throw new ApiError('proxy', response.status,
      { outcomeUnconfirmed: !!options.recoverableCommand });
    if (!response.ok) {
      const details = await problemDetails(response);
      throw new ApiError(response.status >= 500 ? 'server' : 'client', response.status,
        { ...details, outcomeUnconfirmed: !!options.recoverableCommand && response.status >= 500 });
    }
    if (options.expectJson && response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      throw new ApiError('invalid', response.status, { outcomeUnconfirmed: write });
    }
    try { return { data: await response.json(), status: response.status }; }
    catch { throw new ApiError('invalid', response.status, { outcomeUnconfirmed: write }); }
  }
  return {
    get: (path: string, signal?: AbortSignal, options?: RequestOptions) => request('GET', path, undefined, signal, options),
    post: (path: string, body: unknown, signal?: AbortSignal, options?: RequestOptions) => request('POST', path, body, signal, options),
    put: (path: string, body: unknown, signal?: AbortSignal, options?: RequestOptions) => request('PUT', path, body, signal, options),
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
