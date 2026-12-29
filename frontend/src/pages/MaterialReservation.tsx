import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { RequireSession } from '../auth/RequireSession';
import { isOrderId } from '../routing';
import { ApiError } from '../api/client';
import { sameObservation, terminal, type Attempt } from '../reservations/model';
import { useReservationWorkflow } from '../reservations/useReservationWorkflow';
import { ReservationFailure, reservationInUse } from '../components/ReservationFailure';
import { ReservationStatus, ReservationView } from '../components/ReservationView';
import type { ReservationResult } from '../api/materialReservations';
import { useSession } from '../auth/SessionContext';
import { ReservationReceived, reservationPath, resultId } from '../components/ReservationSection';
import home from './Home.module.css';
import detail from './WorkOrderDetail.module.css';
import styles from './MaterialReservation.module.css';
function ReservationPage({ orderId, requestId }: { orderId: string; requestId: string }) {
  const workflow = useReservationWorkflow(orderId); const navigate = useNavigate(); const location = useLocation();
  const [attempt, setAttempt] = useState<Attempt>(); const [error, setError] = useState<unknown>();
  const [storageWarning, setStorageWarning] = useState(false); const [received, setReceived] = useState<ReservationResult>();
  const { status } = useSession(); const live = useRef(true); live.current = status === 'authenticated';
  const [busy, setBusy] = useState(true); const [confirm, setConfirm] = useState(false);
  const active = useRef(false); const alive = useRef(true); const cancelButton = useRef<HTMLButtonElement>(null);
  const releaseButton = useRef<HTMLButtonElement>(null); const revision = useRef<Attempt | undefined>(undefined);
  function accept(data: Attempt) {
    const previous = revision.current;
    if (previous && data.localVersion < previous.localVersion) return;
    if (previous && ((data.localVersion === previous.localVersion && !sameObservation(data, previous))
      || (terminal(previous.status) && data.status !== previous.status)
      || (previous.intent === 'RELEASE' && data.intent !== 'RELEASE')
      || (previous.lastObserved && data.lastObserved && (data.lastObserved.version < previous.lastObserved.version
        || (data.lastObserved.version === previous.lastObserved.version && !sameObservation(data.lastObserved, previous.lastObserved)))))) throw new ApiError('invalid', 200);
    revision.current = data; setAttempt(data);
  }
  useEffect(() => {
    alive.current = true; const controller = new AbortController();
    void workflow.read(requestId, controller.signal).then(data => { if (!controller.signal.aborted) accept(data); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure); })
      .finally(() => { if (!controller.signal.aborted) { setBusy(false); setStorageWarning(!!workflow.storageWarning); } });
    return () => { alive.current = false; controller.abort(); };
  }, [workflow, requestId]);
  useEffect(() => { if (confirm) cancelButton.current?.focus(); }, [confirm]);
  async function execute(operation: 'read' | 'reconcile' | 'release' | 'request') {
    if (active.current) return;
    active.current = true; setBusy(true); setError(undefined); setConfirm(false);
    try {
      if (operation === 'read') {
        const data = await workflow.read(requestId); if (alive.current) accept(data);
      } else {
        const result = operation === 'request' ? await workflow.request() : await workflow[operation](requestId);
        if (result && alive.current) {
          const id = resultId(result);
          if (id !== requestId && !live.current) setReceived(result);
          else if (id !== requestId) void navigate(reservationPath(orderId, id), { state: { blocked: result.kind === 'blocked' } });
          else if (result.kind === 'attempt') accept(result.attempt);
        }
      }
    } catch (failure) {
      if (alive.current) setError(failure);
      // Dopo il rifiuto si rilegge; se la rilettura fallisce resta valida l'ultima osservazione, che il 409 conferma.
      if (alive.current && reservationInUse(failure)) await workflow.read(requestId).then(data => { if (alive.current) accept(data); }).catch(() => undefined);
    }
    finally { active.current = false; if (alive.current) { setBusy(false); setStorageWarning(!!workflow.storageWarning); } }
  }
  const blocked = (location.state as { blocked?: boolean } | null)?.blocked;
  const unconfirmed = error !== undefined && !reservationInUse(error);
  const primary = `${home.primary} ${detail.action}`;
  return <div className={detail.page}>
    <div className={detail.heading}>
      <div><h1>Tentativo di riserva materiali</h1><p className={styles.note}>Conserva questo collegamento: la storia chiusa non è recuperabile senza link.</p></div>
      <div className={detail.links}><Link className={detail.secondary} to={`/commesse/${orderId}`}>Torna alla commessa</Link>
        <Link className={detail.secondary} to={reservationPath(orderId, requestId)}>Collegamento a questo tentativo</Link></div>
    </div>
    {(blocked || storageWarning || received || error !== undefined) && <div className={styles.notices}>
      {blocked && <p className={detail.uncertain} role="status">Un tentativo è già attivo. È stato aperto il tentativo bloccante; la nuova chiave è rimasta libera.</p>}
      {storageWarning && <div className={detail.feedback}><div role="alert"><h2>Memoria locale non disponibile</h2>
        <p>La memoria non è accessibile o il record non è valido. I dati ricevuti dal servizio restano visibili.
          Puoi rileggere, riconciliare o rilasciare questo tentativo usando l’ID nel collegamento.
          Le nuove richieste sono bloccate finché la memoria locale non torna utilizzabile.</p></div></div>}
      {received && <div className={detail.feedback}><ReservationReceived orderId={orderId} result={received} /></div>}
      {error !== undefined && <div className={detail.feedback}><ReservationFailure error={error} orderId={orderId} /></div>}
      {attempt && unconfirmed && <p>Seguono i dati dell’ultima osservazione valida; il comando successivo non è confermato.</p>}
    </div>}
    <div className={styles.panel}>
      {attempt && <ReservationStatus attempt={attempt} historical={unconfirmed || busy} />}
      <div className={styles.actions}>
        {busy && <p className={styles.busy} role="status">Operazione in corso…</p>}
        <button className={attempt ? detail.secondary : primary} disabled={busy} onClick={() => void execute('read')}>Rileggi tentativo</button>
        {attempt && ['PENDING', 'UNKNOWN', 'RELEASE_PENDING'].includes(attempt.status) && <button className={primary} disabled={busy} onClick={() => void execute('reconcile')}>Riconcilia tentativo</button>}
        {attempt?.status === 'RESERVED' && <button className={detail.secondary} ref={releaseButton} disabled={busy} onClick={() => setConfirm(true)}>Rilascia riserva</button>}
        {attempt && terminal(attempt.status) && <button className={primary} disabled={busy || storageWarning} onClick={() => void execute('request')}>Nuovo tentativo</button>}
      </div>
      {confirm && <div role="dialog" aria-labelledby="release-title" className={styles.confirm} onKeyDown={event => {
        if (event.key === 'Escape') { setConfirm(false); releaseButton.current?.focus(); }
      }}><div><h2 id="release-title">Confermi il rilascio totale?</h2><p>Tutti i materiali della riserva saranno liberati. L’operazione non elimina la commessa.</p></div>
        <div className={styles.choices}><button className={detail.secondary} ref={cancelButton} onClick={() => { setConfirm(false); releaseButton.current?.focus(); }}>Annulla</button>
          <button className={primary} disabled={busy} onClick={() => void execute('release')}>Conferma rilascio totale</button></div></div>}
    </div>
    {attempt && <ReservationView attempt={attempt} />}
  </div>;
}
export function MaterialReservation() {
  const { orderId, requestId } = useParams();
  if (!isOrderId(orderId) || !isOrderId(requestId)) return <div className={detail.page}><h1>ID non valido</h1>
    <p>Servono due UUID completi. Nessun login o richiesta API è stato avviato.</p><Link className={detail.secondary} to="/commesse">Torna alla ricerca</Link></div>;
  return <RequireSession><ReservationPage key={`${orderId}/${requestId}`} orderId={orderId} requestId={requestId} /></RequireSession>;
}
