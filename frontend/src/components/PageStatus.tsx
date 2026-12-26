import { ApiError, type ServiceName } from '../api/client';
import { useSession } from '../auth/SessionContext';
import type { Reading } from '../reading/useReader';
import { ReadFailure } from './ServiceFailure';
import { clock } from './instants';
import styles from '../pages/WorkOrders.module.css';
/** Avvisi e Aggiorna, uguali in tutte le pagine. L'orario non è un annuncio: cambia a ogni lettura. */
export function PageStatus<T>({ reading, service, busy, expected }:
  { reading: Reading<T>; service: ServiceName; busy: boolean; expected?: boolean }) {
  const { data, error, loading, updatedAt, control } = reading; const live = useSession().status === 'authenticated';
  // A sessione finita lo dice già l'avviso sopra la pagina.
  const told = !live && error instanceof ApiError && error.kind === 'unauthorized';
  return <>{error !== undefined && !expected && !told && <ReadFailure error={error} service={service} stale={data !== undefined} />}
    {loading && data === undefined && <p role="status">Caricamento…</p>}
    <div className={styles.actions}><button className={styles.quiet} disabled={loading || busy || !live} onClick={control.refresh}>Aggiorna</button>
      {updatedAt !== undefined && <span className={styles.meta}>Ultima lettura: {clock(updatedAt)}</span>}</div></>;
}
