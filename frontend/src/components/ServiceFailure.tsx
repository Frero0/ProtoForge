import { ApiError, type ServiceName } from '../api/client';
import { problemText, type ProblemContext } from '../api/problemText';
import styles from '../pages/WorkOrders.module.css';
export function ProblemBody({ error, service, context }: { error: unknown; service: ServiceName; context?: ProblemContext }) {
  const { message, action } = problemText(error, service, context);
  const technical = error instanceof ApiError ? [error.status && `HTTP ${error.status}`, error.code].filter(Boolean).join(' · ') : '';
  return <><p>{message}{action && ` ${action}`}</p>{technical && <p className={styles.meta}>{technical}</p>}</>;
}
/** Errore di lettura: i dati eventualmente già mostrati restano quelli dell'ultima lettura riuscita. */
export function ReadFailure({ error, service, stale }: { error: unknown; service: ServiceName; stale: boolean }) {
  return <div role="alert" className={styles.error}><h2>Lettura non riuscita</h2><ProblemBody error={error} service={service} />
    {stale && <p>Restano visibili i dati dell’ultima lettura riuscita.</p>}</div>;
}
