import { RequireSession } from '../auth/RequireSession';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { useProductionApi } from '../api/useApi';
import { readWorkOrder } from '../api/workOrders';
import { ApiFailure } from '../components/ApiFailure';
import { WorkOrderView } from '../components/WorkOrderView';
import { ReservationSection } from '../components/ReservationSection';
import { isOrderId, outcomesPath, planPath } from '../routing';
import type { WorkOrder } from '../workOrders/model';
import styles from './WorkOrders.module.css';
type Result = { state: 'loading' } | { state: 'ready'; order: WorkOrder; status: number } | { state: 'error'; error: ApiError };
function OrderDetail({ id }: { id: string }) {
  const api = useProductionApi();
  const location = useLocation();
  const created = (location.state as { createdId?: unknown } | null)?.createdId === id;
  const [result, setResult] = useState<Result>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult({ state: 'loading' });
    void readWorkOrder(api, id, controller.signal).then(({ order, status }) => {
      if (!controller.signal.aborted) setResult({ state: 'ready', order, status });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ state: 'error', error: error instanceof ApiError ? error : new ApiError('invalid') });
    });
    return () => controller.abort();
  }, [api, id, attempt]);
  return <section className={styles.page}><h1>Dettaglio commessa</h1>
    <div className={styles.actions}><Link to="/commesse">Cerca un’altra commessa</Link><Link to="/commesse/nuova">Nuova commessa</Link></div>
    {created && <div className={styles.success} role="status"><h2>Commessa salvata</h2><p>ID: <code>{id}</code>. Conserva questo collegamento per riaprire il dettaglio.</p></div>}
    {result.state === 'loading' && <p role="status">Caricamento della commessa…</p>}
    {result.state === 'error' && <><ApiFailure error={result.error} /><button onClick={() => setAttempt(n => n + 1)}>Rileggi commessa</button></>}
    {result.state === 'ready' && <><p className={styles.meta}>HTTP {result.status} · Dati salvati in Produzione</p><nav className={styles.actions} aria-label="Avanzamento della commessa"><Link to={planPath(id)}>Lavorazioni</Link><Link to={outcomesPath(id)}>Esiti e rilavorazioni</Link></nav>
      <WorkOrderView order={result.order} /><ReservationSection key={id} orderId={id} /></>}
  </section>;
}
export function WorkOrderDetail() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <section className={styles.page}><h1>ID non valido</h1>
    <p>Il collegamento deve contenere un UUID completo. Nessuna richiesta è stata inviata al servizio.</p><Link to="/commesse">Torna alla ricerca</Link></section>;
  // Un ID malformato è un errore locale del percorso; solo un ID valido richiede la sessione.
  return <RequireSession><OrderDetail key={orderId} id={orderId} /></RequireSession>;
}
