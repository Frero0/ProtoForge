import type { ReactNode } from 'react';
import type { WorkOrder } from '../workOrders/model';
import { quoteStatusLabels, readableInstant } from '../workOrders/presentation';
import shared from '../pages/Shared.module.css';
import styles from '../pages/WorkOrderDetail.module.css';
export function WorkOrderSummary({ order }: { order: WorkOrder }) {
  return <dl className={shared.summary}>
    <div><dt>Quantità</dt><dd>{order.quantity}</dd></div>
    <div><dt>Creata il</dt><dd><time dateTime={order.createdAt} title={order.createdAt}>{readableInstant(order.createdAt)}</time></dd></div>
    <div><dt>ID commessa</dt><dd><code>{order.id}</code></dd></div>
  </dl>;
}
/** I dati salvati; `children` è il riquadro della riserva, che precede il preventivo. */
export function WorkOrderView({ order, children }: { order: WorkOrder; children: ReactNode }) {
  const spec = order.specification;
  return <div className={shared.columns}>
    <section className={shared.card} aria-labelledby="specifica"><h2 id="specifica">Specifica salvata</h2>
      <dl className={shared.details}>
        <dt>Titolo</dt><dd>{spec.title}</dd>
        <dt>ID specifica</dt><dd><code>{spec.id}</code></dd><dt>Revisione</dt><dd>{spec.revision}</dd>
        <dt>Materiale</dt><dd><code>{spec.materialCode}</code></dd>
        <dt>Tolleranze</dt><dd>{spec.tolerances}</dd>
      </dl>
      <div className={styles.planned}>
        <h3>Lavorazioni previste</h3><p className={shared.hint}>Descrizioni della specifica, in ordine di sequenza. Non indicano lavorazioni avviate.</p>
        <ol className={styles.operations}>{[...spec.operations].sort((a, b) => a.sequence - b.sequence).map((op, index) =>
          <li key={`${op.sequence}-${index}`} value={op.sequence}><strong>{op.code}</strong><p>{op.description}</p></li>)}</ol>
      </div>
    </section>
    <div className={shared.side}>
      {children}
      <section className={shared.card} aria-labelledby="preventivo"><h2 id="preventivo">Preventivo salvato</h2>
        <dl className={shared.details}><dt>ID preventivo</dt><dd><code>{order.quote.id}</code></dd>
          <dt>Stato preventivo</dt><dd>{quoteStatusLabels[order.quote.status]}</dd><dt>Quantità preventivo</dt><dd>{order.quote.quantity}</dd></dl>
      </section>
    </div>
  </div>;
}
