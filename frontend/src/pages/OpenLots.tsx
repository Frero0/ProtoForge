import { useCallback } from 'react';
import { Link } from 'react-router';
import { readOpenLots } from '../api/inspections';
import { useQualityApi } from '../api/useApi';
import { Instant } from '../components/Instant';
import { PageStatus } from '../components/PageStatus';
import arrow from '../design/assets/arrow.svg';
import type { LotCounts, OpenLot } from '../inspections/model';
import { useReader } from '../reading/useReader';
import { lotPath } from '../routing';
import { italian } from '../workOrders/presentation';
import shared from './Shared.module.css';
import styles from './OpenLots.module.css';
const never = () => false;

// Gli stessi segni di Esiti e rilavorazioni, disegnati nella pagina: la configurazione pubblicata non ammette immagini incorporate nei CSS.
const marks = { again: 'M8 4.4V8l2.4 1.5', accepted: 'M4.5 8.3 7 10.8l4.5-5.3', rejected: 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2' };
function Mark({ kind }: { kind: keyof typeof marks }) {
  return <svg className={`${styles.mark} ${styles[kind]}`} viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" /><path d={marks[kind]} /></svg>;
}
function Counts({ counts, quantity }: { counts: LotCounts; quantity: number }) {
  const items: [label: string, value: number, look?: string, mark?: keyof typeof marks][] = [['Pezzi', quantity], ['Da verificare', counts.awaitingInspection, styles.todo],
    ['Da riverificare', counts.awaitingReinspection, `${styles.todo} ${styles.again}`, 'again'], ['Accettati', counts.accepted, undefined, 'accepted'], ['Respinti', counts.rejected, styles.rejected, 'rejected']];
  // Segni e risalto solo se ci sono pezzi in quello stato: uno zero non richiede attenzione.
  return <dl className={styles.counts}>{items.map(([label, value, look, mark]) => <div key={label} className={value > 0 ? look : styles.none}>
    <dt>{label}</dt><dd>{mark && value > 0 && <Mark kind={mark} />}{italian(String(value))}</dd></div>)}</dl>;
}
/** Il collegamento è uno solo, sul codice, e copre tutta la scheda. */
function LotCard({ lot }: { lot: OpenLot }) {
  const again = lot.counts.awaitingReinspection;
  return <article className={styles.lot} aria-label={`Lotto ${lot.workOrderCode}`}>
    <div className={styles.title}><h2><Link to={lotPath(lot.workOrderId)}>{lot.workOrderCode}</Link></h2><p>Aperto il <Instant value={lot.openedAt} /></p></div>
    {again > 0 && <p className={styles.notice}><Mark kind="again" />{again === 1 ? '1 pezzo rilavorato' : `${italian(String(again))} pezzi rilavorati`} da riverificare</p>}
    <span className={styles.open} aria-hidden="true">Apri il lotto<img src={arrow} alt="" /></span>
    <Counts counts={lot.counts} quantity={lot.quantity} /></article>;
}
export function OpenLots() {
  const api = useQualityApi();
  const read = useCallback((signal: AbortSignal) => readOpenLots(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never }); const lots = reading.data;
  return <div className={shared.page}><div className={styles.intro}><h1>Lotti da verificare</h1>
    <p>Un lotto compare quando Produzione completa l’ultima lavorazione e resta qui finché ha pezzi da verificare o da riverificare.</p></div>
    <div className={styles.overview}><div className={styles.reading}><PageStatus reading={reading} service="Qualità" busy={false} /></div>
      {lots && lots.length > 0 && <p className={styles.total}><strong>{italian(String(lots.length))} {lots.length === 1 ? 'lotto' : 'lotti'}</strong>{lots.length > 1 && ', dal meno recente'}</p>}</div>
    {lots?.length === 0 && <p className={styles.empty}>Nessun lotto da verificare in questo momento. L’elenco si aggiorna da solo.</p>}
    {lots && lots.length > 0 && <div className={styles.lots}>{lots.map(lot => <LotCard key={lot.workOrderId} lot={lot} />)}</div>}
  </div>;
}
