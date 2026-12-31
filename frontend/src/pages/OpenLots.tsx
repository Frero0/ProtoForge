import { useCallback } from 'react';
import { Link } from 'react-router';
import { readOpenLots } from '../api/inspections';
import { useQualityApi } from '../api/useApi';
import { Instant } from '../components/Instant';
import { LotMark, LotSummary } from '../components/LotSummary';
import { PageStatus } from '../components/PageStatus';
import arrow from '../design/assets/arrow.svg';
import type { OpenLot } from '../inspections/model';
import { useReader } from '../reading/useReader';
import { lotPath } from '../routing';
import { italian } from '../workOrders/presentation';
import shared from './Shared.module.css';
import styles from './OpenLots.module.css';
const never = () => false;
/** Il collegamento è uno solo, sul codice, e copre tutta la scheda. */
function LotCard({ lot }: { lot: OpenLot }) {
  const again = lot.counts.awaitingReinspection;
  return <article className={`${shared.entry} ${styles.lot}`} aria-label={`Lotto ${lot.workOrderCode}`}>
    <div className={shared.title}><h2><Link to={lotPath(lot.workOrderId)}>{lot.workOrderCode}</Link></h2><p>Aperto il <Instant value={lot.openedAt} /></p></div>
    {again > 0 && <p className={shared.badge}><LotMark kind="again" />{again === 1 ? '1 pezzo rilavorato' : `${italian(String(again))} pezzi rilavorati`} da riverificare</p>}
    <span className={shared.open} aria-hidden="true">Apri il lotto<img src={arrow} alt="" /></span>
    <LotSummary counts={lot.counts} quantity={lot.quantity} /></article>;
}
export function OpenLots() {
  const api = useQualityApi();
  const read = useCallback((signal: AbortSignal) => readOpenLots(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never }); const lots = reading.data;
  return <div className={shared.page}><div className={shared.intro}><h1>Lotti da verificare</h1>
    <p>Un lotto compare quando Produzione completa l’ultima lavorazione e resta qui finché ha pezzi da verificare o da riverificare.</p></div>
    <div className={shared.overview}><div className={`${shared.reading} ${shared.loading}`}><PageStatus reading={reading} service="Qualità" busy={false} /></div>
      {lots && lots.length > 0 && <p className={`${shared.about} ${shared.total}`}><strong>{italian(String(lots.length))} {lots.length === 1 ? 'lotto' : 'lotti'}</strong>{lots.length > 1 && ', dal meno recente'}</p>}</div>
    {lots?.length === 0 && <p className={shared.empty}>Nessun lotto da verificare in questo momento. L’elenco si aggiorna da solo.</p>}
    {lots && lots.length > 0 && <div className={shared.entries}>{lots.map(lot => <LotCard key={lot.workOrderId} lot={lot} />)}</div>}
  </div>;
}
