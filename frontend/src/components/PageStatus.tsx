import type { ServiceName } from '../api/client';
import type { Reading } from '../reading/useReader';
import { ExpiryNotice } from './ExpiryNotice';
import { ReadFailure } from './ServiceFailure';
import { clock } from './instants';
import styles from '../pages/WorkOrders.module.css';
/** Avvisi e Aggiorna, uguali in tutte le pagine. L'orario non è un annuncio: cambia a ogni lettura. */
export function PageStatus<T>({ reading, service, periodic, busy, expected }:
  { reading: Reading<T>; service: ServiceName; periodic: boolean; busy: boolean; expected?: boolean }) {
  const { data, error, loading, expired, updatedAt, control } = reading;
  return <><ExpiryNotice expired={expired} periodic={periodic} />
    {error !== undefined && !expected && <ReadFailure error={error} service={service} stale={data !== undefined} />}
    {loading && data === undefined && <p role="status">Caricamento…</p>}
    <div className={styles.actions}><button className={styles.quiet} disabled={loading || busy} onClick={control.refresh}>Aggiorna</button>
      {updatedAt !== undefined && <span className={styles.meta}>Ultima lettura: {clock(updatedAt)}</span>}</div></>;
}
