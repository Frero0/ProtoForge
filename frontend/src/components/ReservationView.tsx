import { technicalCauses, type Attempt, type MaterialLine } from '../reservations/model';
import styles from '../pages/WorkOrders.module.css';
export const stateLabels: Record<Attempt['status'], string> = {
  PENDING: 'Riserva non confermata: decisione in attesa', UNKNOWN: 'Riserva non confermata: esito incerto',
  RESERVED: 'Riserva confermata', REJECTED: 'Richiesta rifiutata',
  RELEASE_PENDING: 'Rilascio non confermato', RELEASED: 'Riserva rilasciata',
};
const reasons: Record<string, string> = { INSUFFICIENT_STOCK: 'Scorte insufficienti', MATERIAL_NOT_USABLE: 'Materiale o unità non utilizzabili',
  ACTIVE_RESERVATION_EXISTS: 'Un altro tentativo è attivo: questo tentativo è stato rifiutato' };
function MaterialLines({ lines }: { lines: MaterialLine[] }) {
  return <ul>{[...lines].sort((a, b) => a.materialCode.localeCompare(b.materialCode)).map(line => <li key={line.materialCode}>
    <strong>{line.materialCode}</strong>: {line.quantity} {line.unit}</li>)}</ul>;
}
export function ReservationView({ attempt, historical = false }: { attempt: Attempt; historical?: boolean }) {
  const demand = attempt.demand; const decision = attempt.lastObserved;
  return <>
    <div role="status" className={attempt.status === 'RESERVED' && !historical ? styles.success : styles.group}>
      <h2>{historical ? `Ultima osservazione: ${attempt.status}` : stateLabels[attempt.status]}</h2><p>Stato: <strong>{attempt.status}</strong> · Intenzione: {attempt.intent}</p>
      {attempt.technicalCause && <p>{technicalCauses[attempt.technicalCause]}</p>}
      {attempt.status === 'PENDING' && <p>Produzione non ha ancora registrato una decisione conclusiva. Rileggi o riconcilia esplicitamente.</p>}
      {attempt.status === 'RELEASE_PENDING' && <p>L’ultima conferma di riserva non conferma il rilascio. Non avviare un nuovo tentativo.</p>}
    </div>
    <dl className={styles.details}><dt>ID tentativo</dt><dd>{attempt.requestId}</dd><dt>ID commessa</dt><dd>{attempt.workOrderId}</dd>
      <dt>Ultimo aggiornamento locale (UTC)</dt><dd>{attempt.updatedAt}</dd></dl>
    {decision?.status === 'REJECTED' && <section><h2>{reasons[decision.reasonCode!]}</h2>
      {decision.blockingRequestId && <p>Tentativo bloccante: {decision.blockingRequestId}</p>}
      {decision.shortages && <><p>Disponibilità osservata al momento della decisione ({decision.createdAt}, UTC), non giacenza attuale.</p>
        <ul>{decision.shortages.map(line => <li key={line.materialCode}>{line.materialCode}: richiesto {line.requested} {line.unit}; disponibile {line.available} {line.unit}</li>)}</ul></>}
    </section>}
    <section className={styles.group}><h2>Fabbisogno salvato</h2>
      <dl className={styles.details}><dt>Specifica e revisione</dt><dd>{demand.specificationId} / {demand.specificationRevision}</dd>
        <dt>Revisione ricetta</dt><dd>{demand.recipeRevision}</dd><dt>Quantità commessa</dt><dd>{demand.orderQuantity}</dd>
        <dt>Acquisito (UTC)</dt><dd>{demand.capturedAt}</dd></dl>
      <h3>Per manufatto</h3><MaterialLines lines={demand.perPiece} /><h3>Totale richiesto</h3><MaterialLines lines={demand.lines} />
    </section>
  </>;
}
