import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { localView, useReservationWorkflow } from '../reservations/useReservationWorkflow';
import { ReservationFailure } from './ReservationFailure';
import styles from '../pages/WorkOrders.module.css';
export const reservationPath = (orderId: string, requestId: string) => `/commesse/${orderId}/riserve/${requestId}`;
export function ReservationSection({ orderId }: { orderId: string }) {
  const workflow = useReservationWorkflow(orderId);
  const navigate = useNavigate();
  const [view, setView] = useState(() => localView(orderId));
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const knownId = view.local.command?.requestId ?? view.local.lastRequestId;
  const sending = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function request() {
    if (sending.current) return;
    sending.current = true; setBusy(true); setError(undefined);
    try {
      const result = await workflow.request();
      if (result && alive.current) {
        const id = result.kind === 'attempt' ? result.attempt.requestId : result.kind === 'rejected' ? result.decision.requestId : result.requestId;
        void navigate(reservationPath(orderId, id), { state: { blocked: result.kind === 'blocked' } });
      }
    } catch (failure) { if (alive.current) setError(failure); }
    finally { sending.current = false; if (alive.current) { setBusy(false); setView(localView(orderId)); } }
  }
  return <section className={styles.group} aria-labelledby="materials-title"><h2 id="materials-title">Riserva materiali</h2>
    <p>Richiedi l’intero fabbisogno della commessa. La riserva non avvia le lavorazioni.</p>
    <p>La storia dei tentativi chiusi non è recuperabile senza il relativo collegamento. Conserva i link dei tentativi.</p>
    {!!(error || view.error) && <ReservationFailure error={error || view.error} orderId={orderId} />}
    {view.local.command?.state === 'uncertain' && <p role="status">Esito incerto del precedente invio. Ripeti esplicitamente con la stessa chiave per ritrovare il tentativo.</p>}
    <div className={styles.actions}>
      {knownId && <Link to={reservationPath(orderId, knownId)}>Apri il tentativo noto</Link>}
      <button disabled={busy || !!view.error} onClick={() => void request()}>{busy ? 'Richiesta in corso…'
        : view.local.command?.requestId ? 'Rileggi il tentativo noto' : 'Richiedi materiali'}</button>
    </div>
  </section>;
}
