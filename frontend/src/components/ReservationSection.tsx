import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { localView, useReservationWorkflow } from '../reservations/useReservationWorkflow';
import type { ReservationResult } from '../api/materialReservations';
import { useSession } from '../auth/SessionContext';
import { stateLabels } from './ReservationView';
import { ReservationFailure } from './ReservationFailure';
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
  return <section className={styles.group} aria-labelledby="materials-title"><h2 id="materials-title">Riserva materiali</h2>
    <p>Richiedi l’intero fabbisogno della commessa. La riserva non avvia le lavorazioni.</p>
    <p>La storia dei tentativi chiusi non è recuperabile senza il relativo collegamento. Conserva i link dei tentativi.</p>
    {received && <ReservationReceived orderId={orderId} result={received} />}
    {!!(error || view.error) && <ReservationFailure error={error || view.error} orderId={orderId} />}
    {view.local.command?.state === 'uncertain' && <p role="status">Esito incerto del precedente invio. {status === 'authenticated' ? 'Ripeti' : 'Dopo l’accesso ripeti'} esplicitamente con la stessa chiave per ritrovare il tentativo.</p>}
    <div className={styles.actions}>
      {knownId && <Link to={reservationPath(orderId, knownId)}>Apri il tentativo noto</Link>}
      <button disabled={busy || !!view.error} onClick={() => void request()}>{busy ? 'Richiesta in corso…'
        : view.local.command?.requestId ? 'Rileggi il tentativo noto' : 'Richiedi materiali'}</button>
    </div>
  </section>;
}
