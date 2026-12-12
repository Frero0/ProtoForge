import { useProductionApi } from '../api/useProductionApi';
import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../auth/SessionContext';
import { ApiError, errorMessages } from '../api/client';
import { displayIdentity } from '../auth/oidc';
export function Diagnostics() {
  const session = useSession();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ status: 'loading' | 'ok' | 'error'; message: string; httpStatus?: number }>({ status: 'loading', message: '' });
  const api = useProductionApi();
  const load = useCallback(async (signal: AbortSignal) => {
    setResult({ status: 'loading', message: '' });
    try {
      const { data, status } = await api.get('/api/production/diagnostics', signal);
      if (!data || typeof data !== 'object' || !('service' in data) || data.service !== 'production') throw new ApiError('invalid', status);
      if (!signal.aborted) setResult({ status: 'ok', message: 'Produzione è raggiungibile. Accesso autorizzato.', httpStatus: status });
    } catch (error) {
      if (!signal.aborted) setResult({ status: 'error', message: error instanceof ApiError ? errorMessages[error.kind] : errorMessages.invalid, httpStatus: error instanceof ApiError ? error.status : undefined });
    }
  }, [api]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load, attempt]);
  const identity = session.user ? displayIdentity(session.user.access_token, session.user.profile) : null;
  return <section><h1>Diagnostica di Produzione</h1>
    {identity && <p>Accesso come <strong>{identity.name}</strong> · Ruolo: <strong>{identity.role}</strong></p>}
    <p>Controlla il collegamento e il permesso di accesso del tuo account.</p>
    <div role="status" aria-live="polite"><h2>{result.status === 'loading' ? 'Verifica in corso…' : result.status === 'ok' ? 'Collegamento riuscito' : 'Verifica non riuscita'}</h2><p>{result.message}</p>
      {result.httpStatus !== undefined && <p><code>HTTP {result.httpStatus}{result.status === 'ok' ? ' · {"service":"production"}' : ''}</code></p>}
    </div>
    <button disabled={result.status === 'loading'} onClick={() => setAttempt(n => n + 1)}>Ripeti la verifica</button>
  </section>;
}
