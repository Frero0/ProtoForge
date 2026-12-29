import { technicalCauses, type Attempt, type MaterialLine, type Shortage } from '../reservations/model';
import { readableInstant } from '../workOrders/presentation';
import detail from '../pages/WorkOrderDetail.module.css';
import styles from '../pages/MaterialReservation.module.css';
export const stateLabels: Record<Attempt['status'], string> = {
  PENDING: 'Riserva non confermata: decisione in attesa', UNKNOWN: 'Riserva non confermata: esito incerto',
  RESERVED: 'Riserva confermata', REJECTED: 'Richiesta rifiutata',
  RELEASE_PENDING: 'Rilascio non confermato', RELEASED: 'Riserva rilasciata',
};
// Dopo «Ultima osservazione»: mai uguali a uno stato corrente.
const observedLabels: Record<Attempt['status'], string> = {
  PENDING: 'decisione in attesa', UNKNOWN: 'esito incerto', RESERVED: 'riserva confermata', REJECTED: 'richiesta rifiutata',
  RELEASE_PENDING: 'rilascio non confermato', RELEASED: 'riserva rilasciata',
};
const intentLabels: Record<Attempt['intent'], string> = { RESERVE: 'Riserva', RELEASE: 'Rilascio' };
const tones: Partial<Record<Attempt['status'], string>> = {
  PENDING: styles.waiting, UNKNOWN: styles.waiting, RELEASE_PENDING: styles.waiting, RESERVED: styles.confirmed, REJECTED: styles.rejected,
};
const reasons: Record<string, string> = { INSUFFICIENT_STOCK: 'Scorte insufficienti', MATERIAL_NOT_USABLE: 'Materiale o unità non utilizzabili',
  ACTIVE_RESERVATION_EXISTS: 'Un altro tentativo è attivo: questo tentativo è stato rifiutato' };
const byCode = (a: { materialCode: string }, b: { materialCode: string }) => a.materialCode.localeCompare(b.materialCode);
function Instant({ value }: { value: string }) {
  return <time dateTime={value} title={value}>{readableInstant(value, true)}</time>;
}
/** I ruoli restano espliciti: su schermi stretti le righe diventano blocchi e la tabella perderebbe il proprio significato. */
function MaterialTable({ labelledBy, columns, rows, scarce = false }:
  { labelledBy: string; columns: [string, string]; rows: { code: string; values: [string, string] }[]; scarce?: boolean }) {
  return <table role="table" className={`${styles.materials} ${scarce ? styles.scarce : ''}`} aria-labelledby={labelledBy}>
    <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Materiale</th>{columns.map(name => <th role="columnheader" scope="col" key={name}>{name}</th>)}</tr></thead>
    <tbody role="rowgroup">{rows.map(row => <tr role="row" key={row.code}><th role="rowheader" scope="row"><code>{row.code}</code></th>
      {row.values.map((value, index) => <td role="cell" key={columns[index]} data-label={columns[index]}>{value}</td>)}</tr>)}</tbody>
  </table>;
}
// Solo notazione: si lavora sul testo ricevuto, perché un numero perderebbe cifre nelle quantità più lunghe.
const italian = (value: string) => {
  const [whole, decimals] = value.split('.');
  return whole.replace(/\B(?=(?:\d{3})+$)/g, '.') + (decimals === undefined ? '' : `,${decimals}`);
};
const amount = (quantity: string, unit: string) => `${italian(quantity)} ${unit}`;
const shortageRows = (lines: Shortage[]) => [...lines].sort(byCode).map(line =>
  ({ code: line.materialCode, values: [amount(line.requested, line.unit), amount(line.available, line.unit)] as [string, string] }));
// Il contratto garantisce gli stessi materiali per manufatto e in totale.
const demandRows = (perPiece: MaterialLine[], total: MaterialLine[]) => [...total].sort(byCode).map(line => {
  const single = perPiece.find(item => item.materialCode === line.materialCode)!;
  return { code: line.materialCode, values: [amount(single.quantity, single.unit), amount(line.quantity, line.unit)] as [string, string] };
});
/** `historical`: i dati restano visibili, ma non sono presentati come stato corrente. */
export function ReservationStatus({ attempt, historical }: { attempt: Attempt; historical: boolean }) {
  return <div role="status" className={`${styles.status} ${historical ? '' : tones[attempt.status] ?? ''}`}>
    <h2>{historical ? `Ultima osservazione: ${observedLabels[attempt.status]}` : stateLabels[attempt.status]}</h2>
    {attempt.technicalCause && <p>{technicalCauses[attempt.technicalCause]}</p>}
    {attempt.status === 'PENDING' && <p>Produzione non ha ancora registrato una decisione conclusiva. Rileggi o riconcilia esplicitamente.</p>}
    {attempt.status === 'RELEASE_PENDING' && <p>L’ultima conferma di riserva non conferma il rilascio. Non avviare un nuovo tentativo.</p>}
  </div>;
}
export function ReservationView({ attempt }: { attempt: Attempt }) {
  const demand = attempt.demand; const decision = attempt.lastObserved;
  return <div className={detail.columns}>
    <div className={detail.side}>
      {decision?.status === 'REJECTED' && <section className={`${detail.card} ${styles.decision}`} aria-labelledby="motivo"><h2 id="motivo">{reasons[decision.reasonCode!]}</h2>
        {decision.blockingRequestId && <p>Tentativo bloccante: <code>{decision.blockingRequestId}</code></p>}
        {decision.shortages && <><p className={detail.hint}>Disponibilità osservata al momento della decisione (<Instant value={decision.createdAt} />), non giacenza attuale.</p>
          <MaterialTable labelledBy="motivo" columns={['Richiesto', 'Disponibile']} rows={shortageRows(decision.shortages)} scarce /></>}
      </section>}
      <section className={detail.card} aria-labelledby="fabbisogno"><h2 id="fabbisogno">Fabbisogno salvato</h2>
        <MaterialTable labelledBy="fabbisogno" columns={['Per manufatto', 'Totale richiesto']} rows={demandRows(demand.perPiece, demand.lines)} />
        <dl className={`${detail.details} ${styles.origin}`}><dt>Quantità commessa</dt><dd>{italian(String(demand.orderQuantity))}</dd>
          <dt>Specifica e revisione</dt><dd><code>{demand.specificationId}</code> / {demand.specificationRevision}</dd>
          <dt>Revisione ricetta</dt><dd>{demand.recipeRevision}</dd>
          <dt>Acquisito il</dt><dd><Instant value={demand.capturedAt} /></dd></dl>
      </section>
    </div>
    <section className={detail.card} aria-labelledby="riferimenti"><h2 id="riferimenti">Riferimenti</h2>
      <dl className={`${detail.details} ${styles.references}`}><dt>ID tentativo</dt><dd><code>{attempt.requestId}</code></dd>
        <dt>ID commessa</dt><dd><code>{attempt.workOrderId}</code></dd>
        <dt>Intenzione</dt><dd>{intentLabels[attempt.intent]}</dd>
        <dt>Codice di stato</dt><dd><code>{attempt.status}</code></dd>
        <dt>Ultimo aggiornamento locale</dt><dd><Instant value={attempt.updatedAt} /></dd></dl>
    </section>
  </div>;
}
