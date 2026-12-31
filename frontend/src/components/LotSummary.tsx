import type { LotCounts } from '../inspections/model';
import { italian } from '../workOrders/presentation';
import styles from './LotSummary.module.css';

// Gli stessi segni di Esiti e rilavorazioni, disegnati nella pagina: la configurazione pubblicata non ammette immagini incorporate nei CSS.
const marks = { again: 'M8 4.4V8l2.4 1.5', accepted: 'M4.5 8.3 7 10.8l4.5-5.3', rejected: 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2' };
export function LotMark({ kind }: { kind: keyof typeof marks }) {
  return <svg className={`${styles.mark} ${styles[kind]}`} viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" /><path d={marks[kind]} /></svg>;
}
/** I conteggi del lotto; `compact` li mette in una riga, dove il lotto è solo il contesto. */
export function LotSummary({ counts, quantity, compact }: { counts: LotCounts; quantity: number; compact?: boolean }) {
  const items: [label: string, value: number, look?: string, mark?: keyof typeof marks][] = [['Pezzi', quantity], ['Da verificare', counts.awaitingInspection, styles.todo],
    ['Da riverificare', counts.awaitingReinspection, `${styles.todo} ${styles.again}`, 'again'], ['Accettati', counts.accepted, undefined, 'accepted'], ['Respinti', counts.rejected, styles.rejected, 'rejected']];
  // Segni e risalto solo se ci sono pezzi in quello stato: uno zero non richiede attenzione.
  return <dl className={compact ? styles.line : styles.counts}>{items.map(([label, value, look, mark]) => <div key={label} className={value > 0 ? look : styles.none}>
    <dt>{label}</dt><dd>{mark && value > 0 && <LotMark kind={mark} />}{italian(String(value))}</dd></div>)}</dl>;
}
