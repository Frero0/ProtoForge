import { useProductionApi } from '../api/useApi';
import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../auth/SessionContext';
import { ApiError, errorMessage, type ApiErrorKind } from '../api/client';
import { displayIdentity } from '../auth/oidc';
import shared from './Shared.module.css';
import styles from './Diagnostics.module.css';
type Tone = 'good' | 'warning' | 'bad' | 'unknown';
interface Finding { tone: Tone; text: string }
interface Result { status: 'loading' | 'ok' | 'error'; message: string; httpStatus?: number; kind?: ApiErrorKind }
const marks: Record<Tone, string> = { good: 'M4.5 8.3 7 10.8l4.5-5.3', warning: 'M8 4.2v4.6M8 11.6v.1', bad: 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2', unknown: 'M5 8h6' };
function Mark({ tone }: { tone: Tone }) { return <svg className={`${styles.mark} ${styles[tone]}`} viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" /><path d={marks[tone]} /></svg>; }
const unchecked: Finding = { tone: 'unknown', text: 'Non verificato' };
/** Solo ciò che dice questa verifica: senza un sì o un no di Produzione il permesso resta non verificato. */
function findings({ status, kind, httpStatus }: Result): { reachable: Finding; permission: Finding } {
  if (status === 'loading') { const pending: Finding = { tone: 'unknown', text: 'In verifica…' }; return { reachable: pending, permission: pending }; }
  if (status === 'ok') return { reachable: { tone: 'good', text: 'Raggiungibile' }, permission: { tone: 'good', text: 'Autorizzato' } };
  switch (kind) {
    case 'forbidden': return { reachable: { tone: 'good', text: 'Raggiungibile' }, permission: { tone: 'bad', text: 'Negato' } };
    case 'proxy': return { reachable: { tone: 'bad', text: 'Non raggiungibile' }, permission: unchecked };
    case 'network': return { reachable: { tone: 'bad', text: 'Nessuna risposta' }, permission: unchecked };
    case 'unauthorized': case 'client': case 'server':
      // Senza codice HTTP la richiesta non è partita: mancava una sessione valida.
      return { reachable: httpStatus === undefined ? unchecked : { tone: 'warning', text: 'Ha risposto con un errore' }, permission: unchecked };
    default: return { reachable: { tone: 'warning', text: 'Risposta inattesa' }, permission: unchecked };
  }
}
function Row({ label, finding }: { label: string; finding: Finding }) { return <><dt>{label}</dt><dd className={styles.finding}><Mark tone={finding.tone} />{finding.text}</dd></>; }
export function Diagnostics() {
  const session = useSession();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>({ status: 'loading', message: '' });
  const api = useProductionApi();
  const load = useCallback(async (signal: AbortSignal) => {
    setResult({ status: 'loading', message: '' });
    try {
      const { data, status } = await api.get('/api/production/diagnostics', signal);
      if (!data || typeof data !== 'object' || !('service' in data) || data.service !== 'production') throw new ApiError('invalid', status);
      if (!signal.aborted) setResult({ status: 'ok', message: 'Produzione è raggiungibile. Accesso autorizzato.', httpStatus: status });
    } catch (error) {
      const failure = error instanceof ApiError ? error : new ApiError('invalid');
      if (!signal.aborted) setResult({ status: 'error', message: errorMessage(failure, 'Produzione'), httpStatus: failure.status, kind: failure.kind });
    }
  }, [api]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load, attempt]);
  const identity = session.user ? displayIdentity(session.user.access_token, session.user.profile) : null;
  const { reachable, permission } = findings(result); const tone = { loading: 'pending', ok: 'good', error: 'bad' }[result.status];
  return <div className={shared.page}><div className={shared.intro}><h1>Diagnostica di Produzione</h1>
    <p>Controlla il collegamento e il permesso di accesso del tuo account. L’esito riguarda solo Produzione, non gli altri servizi.</p></div>
    <section className={`${styles.outcome} ${styles[tone]}`} aria-label="Esito della verifica">
      {result.status === 'loading' ? <span className={styles.spinner} aria-hidden="true" /> : <Mark tone={result.status === 'ok' ? 'good' : 'bad'} />}
      <div role="status" aria-live="polite"><h2>{result.status === 'loading' ? 'Verifica in corso…' : result.status === 'ok' ? 'Collegamento riuscito' : 'Verifica non riuscita'}</h2>{result.message && <p>{result.message}</p>}
        {result.httpStatus !== undefined && <p><code>HTTP {result.httpStatus}{result.status === 'ok' ? ' · {"service":"production"}' : ''}</code></p>}
      </div>
      <button className={`${shared.primary} ${shared.action}`} disabled={result.status === 'loading'} onClick={() => setAttempt(n => n + 1)}>Ripeti la verifica</button>
    </section>
    <div className={styles.facts}>
      {identity && <section className={shared.card}><h2>Il tuo account</h2><dl className={shared.details}><dt>Accesso come</dt><dd>{identity.name}</dd><dt>Ruolo</dt><dd>{identity.role}</dd></dl></section>}
      <section className={shared.card}><h2>Servizio Produzione</h2><dl className={shared.details}><Row label="Raggiungibilità" finding={reachable} /><Row label="Permesso di accesso" finding={permission} /></dl></section>
    </div>
  </div>;
}
