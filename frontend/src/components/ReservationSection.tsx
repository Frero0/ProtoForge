import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { localView, useReservationWorkflow } from '../reservations/useReservationWorkflow';
import type { ReservationResult } from '../api/materialReservations';
import { useSession } from '../auth/SessionContext';
import { stateLabels } from './ReservationView';
import { ReservationFailure } from './ReservationFailure';
import shared from '../pages/Shared.module.css';
import detail from '../pages/WorkOrderDetail.module.css';
import styles from '../pages/WorkOrders.module.css';
export const reservationPath = (orderId: string, requestId: string) => `/commesse/${orderId}/riserve/${requestId}`;
export const resultId = (result: ReservationResult) => result.kind === 'attempt' ? result.attempt.requestId : result.kind === 'rejected' ? result.decision.requestId : result.requestId;
/** Risposta arrivata a sessione finita: si mostra qui, perché la pagina del tentativo chiederebbe l'accesso. */
export function ReservationReceived({ orderId, result }: { orderId: string; result: ReservationResult }) {
  return <div role="status" className={styles.success}><h2>{result.kind === 'blocked' ? 'Un tentativo è già attivo' : stateLabels[result.kind === 'attempt' ? result.attempt.status : 'REJECTED']}</h2>
    <p>Dopo l’accesso apri <Link to={reservationPath(orderId, resultId(result))}>il tentativo</Link> per i dettagli.</p></div>;
}
export function ReservationSection({ orderId }: { orderId: string }) {
  const workflow = useReservationWorkflow(orderId);
  const navigate = useNavigate();
  const [view, setView] = useState(() => localView(orderId));
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false); const [received, setReceived] = useState<ReservationResult>();
  const { status } = useSession(); const live = useRef(true); live.current = status === 'authenticated';
  const knownId = view.local.command?.requestId ?? view.local.lastRequestId;
  const sending = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function request() {
    if (sending.current) return;
    sending.current = true; setBusy(true); setError(undefined);
    try {
      const result = await workflow.request();
      if (result && alive.current) {
        if (!live.current) setReceived(result);
        else void navigate(reservationPath(orderId, resultId(result)), { state: { blocked: result.kind === 'blocked' } });
      }
    } catch (failure) { if (alive.current) setError(failure); }
    finally { sending.current = false; if (alive.current) { setBusy(false); setView(localView(orderId)); } }
  }
  return <section className={`${shared.card} ${detail.reservation}`} aria-labelledby="materials-title" aria-busy={busy}><h2 id="materials-title">Riserva materiali</h2>
    <p>Richiedi l’intero fabbisogno della commessa. La riserva non avvia le lavorazioni.</p>
    <p className={shared.hint}>La storia dei tentativi chiusi non è recuperabile senza il relativo collegamento. Conserva i link dei tentativi.</p>
    {received && <div className={shared.feedback}><ReservationReceived orderId={orderId} result={received} /></div>}
    {!!(error || view.error) && <div className={shared.feedback}><ReservationFailure error={error || view.error} orderId={orderId} /></div>}
    {view.local.command?.state === 'uncertain' && <p className={shared.uncertain} role="status">Esito incerto del precedente invio. {status === 'authenticated' ? 'Ripeti' : 'Dopo l’accesso ripeti'} esplicitamente con la stessa chiave per ritrovare il tentativo.</p>}
    <div className={`${shared.links} ${detail.requests}`}>
      {knownId && <Link className={shared.secondary} to={reservationPath(orderId, knownId)}>Apri il tentativo noto</Link>}
      <button className={`${shared.primary} ${shared.action} ${detail.request}`} disabled={busy || !!view.error} onClick={() => void request()}>{busy ? 'Richiesta in corso…'
        : view.local.command?.requestId ? 'Rileggi il tentativo noto' : 'Richiedi materiali'}</button>
    </div>
  </section>;
}
