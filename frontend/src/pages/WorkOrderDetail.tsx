import { RequireSession } from '../auth/RequireSession';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { useProductionApi } from '../api/useApi';
import { readWorkOrder } from '../api/workOrders';
import { ApiFailure } from '../components/ApiFailure';
import { WorkOrderSummary, WorkOrderView } from '../components/WorkOrderView';
import { ReservationSection } from '../components/ReservationSection';
import { isOrderId, outcomesPath, planPath } from '../routing';
import type { WorkOrder } from '../workOrders/model';
import { orderStatusLabels } from '../workOrders/presentation';
import arrow from '../design/assets/arrow.svg';
import jobs from '../design/assets/card-jobs.svg';
import machine from '../design/assets/card-machine.svg';
import shared from './Shared.module.css';
import styles from './WorkOrderDetail.module.css';
type Result = { state: 'loading' } | { state: 'ready'; order: WorkOrder } | { state: 'error'; error: ApiError };
function OrderDetail({ id }: { id: string }) {
  const api = useProductionApi();
  const location = useLocation();
  const created = (location.state as { createdId?: unknown } | null)?.createdId === id;
  const [result, setResult] = useState<Result>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult({ state: 'loading' });
    void readWorkOrder(api, id, controller.signal).then(({ order }) => {
      if (!controller.signal.aborted) setResult({ state: 'ready', order });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ state: 'error', error: error instanceof ApiError ? error : new ApiError('invalid') });
    });
    return () => controller.abort();
  }, [api, id, attempt]);
  const order = result.state === 'ready' ? result.order : undefined;
  return <div className={shared.page}>
    <div className={shared.heading}>
      <div className={styles.identity}>
        <h1>{order ? <><small>Dettaglio commessa</small> <span>{order.code}</span></> : 'Dettaglio commessa'}</h1>
        {order && <p className={styles.status}><span className={shared.hidden}>Stato: </span>{orderStatusLabels[order.status]}</p>}
      </div>
      <div className={shared.links}><Link className={shared.secondary} to="/commesse">Cerca un’altra commessa</Link><Link className={shared.secondary} to="/commesse/nuova">Nuova commessa</Link></div>
    </div>
    {created && <div className={shared.feedback}><div role="status"><h2>Commessa salvata</h2><p>ID: <code>{id}</code>. Conserva questo collegamento per riaprire il dettaglio.</p></div></div>}
    {result.state === 'loading' && <p className={styles.loading} role="status">Caricamento della commessa…</p>}
    {result.state === 'error' && <div className={styles.failure}><div className={shared.feedback}><ApiFailure error={result.error} /></div>
      <button className={`${shared.primary} ${shared.action}`} onClick={() => setAttempt(n => n + 1)}>Rileggi commessa</button></div>}
    {order && <><WorkOrderSummary order={order} />
      <nav className={styles.progress} aria-label="Avanzamento della commessa">
        <Link to={planPath(id)}><span className={styles.warm}><img src={machine} alt="" /></span>Lavorazioni<img src={arrow} alt="" /></Link>
        <Link to={outcomesPath(id)}><span><img src={jobs} alt="" /></span>Esiti e rilavorazioni<img src={arrow} alt="" /></Link>
      </nav>
      <WorkOrderView order={order}><ReservationSection key={id} orderId={id} /></WorkOrderView></>}
  </div>;
}
export function WorkOrderDetail() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <div className={shared.page}><h1>ID non valido</h1>
    <p>Il collegamento deve contenere un UUID completo. Nessuna richiesta è stata inviata al servizio.</p><Link className={shared.secondary} to="/commesse">Torna alla ricerca</Link></div>;
  // Un ID malformato è un errore locale del percorso; solo un ID valido richiede la sessione.
  return <RequireSession><OrderDetail key={orderId} id={orderId} /></RequireSession>;
}
