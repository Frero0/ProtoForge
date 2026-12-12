import type { WorkOrder } from '../workOrders/model';
import styles from '../pages/WorkOrders.module.css';
export function WorkOrderView({ order }: { order: WorkOrder }) {
  const spec = order.specification;
  return <>
    <dl className={styles.details}>
      <dt>ID commessa</dt><dd><code>{order.id}</code></dd>
      <dt>Codice commessa</dt><dd>{order.code}</dd>
      <dt>Quantità</dt><dd>{order.quantity}</dd>
      <dt>Stato</dt><dd>{order.status}</dd>
      <dt>Creata il</dt><dd><time dateTime={order.createdAt}>{order.createdAt} · UTC</time></dd>
    </dl>
    <section className={styles.group} aria-labelledby="specifica"><h2 id="specifica">Specifica salvata</h2>
      <dl className={styles.details}>
        <dt>ID specifica</dt><dd>{spec.id}</dd><dt>Revisione</dt><dd>{spec.revision}</dd>
        <dt>Titolo</dt><dd>{spec.title}</dd><dt>Materiale</dt><dd>{spec.materialCode}</dd>
        <dt>Tolleranze</dt><dd>{spec.tolerances}</dd>
      </dl>
      <h3>Lavorazioni previste</h3><p className={styles.hint}>Descrizioni della specifica, in ordine di sequenza. Non indicano lavorazioni avviate.</p>
      <ol className={styles.operations}>{[...spec.operations].sort((a, b) => a.sequence - b.sequence).map((op, index) =>
        <li key={`${op.sequence}-${index}`} value={op.sequence}><strong>{op.code}</strong><p>{op.description}</p></li>)}</ol>
    </section>
    <section className={styles.group} aria-labelledby="preventivo"><h2 id="preventivo">Preventivo salvato</h2>
      <dl className={styles.details}><dt>ID preventivo</dt><dd>{order.quote.id}</dd>
        <dt>Stato preventivo</dt><dd>{order.quote.status}</dd><dt>Quantità preventivo</dt><dd>{order.quote.quantity}</dd></dl>
    </section>
  </>;
}
