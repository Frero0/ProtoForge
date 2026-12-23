import type { LastInspection } from '../inspections/last';
import { outcomeLabels, type LotCounts } from '../inspections/model';
import styles from '../pages/WorkOrders.module.css';
export function LotCountList({ counts, quantity }: { counts: LotCounts; quantity: number }) {
  return <dl className={styles.counts}><div><dt>Pezzi</dt><dd>{quantity}</dd></div><div><dt>Da verificare</dt><dd>{counts.awaitingInspection}</dd></div>
    <div><dt>Da riverificare</dt><dd>{counts.awaitingReinspection}</dd></div><div><dt>Accettati</dt><dd>{counts.accepted}</dd></div><div><dt>Respinti</dt><dd>{counts.rejected}</dd></div></dl>;
}
export function LastInspectionLine({ last }: { last: LastInspection | undefined }) {
  return last ? <p className={styles.success}>Ultima verifica registrata: <strong>{last.pieceId}</strong> {outcomeLabels[last.outcome]} (verifica {last.inspectionNumber}).</p> : null;
}
/** Il lotto non aperto è un'attesa normale, non un errore. */
export function LotNotOpen() {
  return <div role="status" className={styles.warning}><h2>Il lotto non è ancora aperto</h2>
    <p>Può dipendere da lavorazioni ancora da completare, da un’informazione in viaggio da Produzione o da una commessa inesistente: Qualità non distingue i tre casi.</p>
    <p>La pagina continua a controllare da sola.</p></div>;
}
