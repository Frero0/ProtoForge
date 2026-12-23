import { useCallback } from 'react';
import { Link } from 'react-router';
import { readOpenLots } from '../api/inspections';
import { useQualityApi } from '../api/useApi';
import { LotCountList } from '../components/LotParts';
import { PageStatus } from '../components/PageStatus';
import { instant } from '../components/instants';
import { useReader } from '../reading/useReader';
import { lotPath } from '../routing';
import styles from './WorkOrders.module.css';
const never = () => false;
export function OpenLots() {
  const api = useQualityApi();
  const read = useCallback((signal: AbortSignal) => readOpenLots(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never }); const lots = reading.data;
  return <section className={styles.page}><h1>Lotti da verificare</h1>
    <p>Un lotto compare quando Produzione completa l’ultima lavorazione e resta qui finché ha pezzi da verificare o da riverificare.</p>
    <PageStatus reading={reading} service="Qualità" periodic busy={false} />
    {lots?.length === 0 && <p>Nessun lotto da verificare in questo momento. L’elenco si aggiorna da solo.</p>}
    {lots?.map(lot => <article key={lot.workOrderId} className={styles.group} aria-label={`Lotto ${lot.workOrderCode}`}>
      <h2><Link to={lotPath(lot.workOrderId)}>{lot.workOrderCode}</Link></h2><p className={styles.meta}>Aperto il {instant(lot.openedAt)}</p>
      <LotCountList counts={lot.counts} quantity={lot.quantity} /></article>)}</section>;
}
