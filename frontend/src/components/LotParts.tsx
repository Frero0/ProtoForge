import type { LastInspection } from '../inspections/last';
import { outcomeLabels } from '../inspections/model';
import { LotMark } from './LotSummary';
import styles from './LotParts.module.css';
export function LastInspectionLine({ last }: { last: LastInspection | undefined }) {
  return last ? <div className={styles.last}><LotMark kind={last.outcome === 'ACCEPTED' ? 'accepted' : 'rejected'} />
    <p>Ultima verifica registrata: <strong>{last.pieceId}</strong> {outcomeLabels[last.outcome]} (verifica {last.inspectionNumber}).</p></div> : null;
}
export function LotAccepted() {
  return <div className={styles.accepted}><LotMark kind="accepted" /><p>Tutti i pezzi del lotto sono accettati.</p></div>;
}
/** Il lotto non aperto è un'attesa normale, non un errore. */
export function LotNotOpen() {
  return <div role="status" className={styles.waiting}><h2>Il lotto non è ancora aperto</h2>
    <p>Può dipendere da lavorazioni ancora da completare, da un’informazione in viaggio da Produzione o da una commessa inesistente: Qualità non distingue i tre casi.</p>
    <p>La pagina continua a controllare da sola.</p></div>;
}
