import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link, useParams } from 'react-router';
import { readQuality } from '../api/reworks';
import { useProductionApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import type { Command } from '../commands/CommandRun';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { ConfirmBox } from '../components/ConfirmBox';
import { focusIfLost } from '../components/focus';
import { Instant } from '../components/Instant';
import { BoxHome, BoxPlace, useMovingBox } from '../components/MovingBox';
import { PageStatus } from '../components/PageStatus';
import { Paged } from '../components/Paged';
import { defectLabels } from '../inspections/model';
import { useReader } from '../reading/useReader';
import { decisionCommand, reworkCompletionCommand } from '../rework/commands';
import { byUrgency, type OutcomeStatus, type PieceOutcome, type WorkOrderQuality } from '../rework/model';
import { isOrderId, orderPath, planPath } from '../routing';
import { italian } from '../workOrders/presentation';
import { InvalidLink } from './InvalidLink';
import home from './Home.module.css';
import detail from './WorkOrderDetail.module.css';
import styles from './WorkOrderOutcomes.module.css';
const finished = (quality: WorkOrderQuality) => quality.closable;

// Segni disegnati nella pagina: la configurazione pubblicata non ammette immagini incorporate nei CSS.
const marks: Record<OutcomeStatus, string> = { REJECTED: 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2', IN_REWORK: 'M4.7 8h.01M8 8h.01M11.3 8h.01',
  AWAITING_REINSPECTION: 'M8 4.4V8l2.4 1.5', ACCEPTED: 'M4.5 8.3 7 10.8l4.5-5.3' };
const tones: Record<OutcomeStatus, string> = { REJECTED: styles.rejected, IN_REWORK: styles.reworking, AWAITING_REINSPECTION: styles.awaiting, ACCEPTED: styles.accepted };
function Mark({ status }: { status: OutcomeStatus }) {
  return <svg className={`${styles.mark} ${tones[status]}`} viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" /><path d={marks[status]} /></svg>;
}
function Counts({ quality: { counts, quantity } }: { quality: WorkOrderQuality }) {
  const items: [string, number, OutcomeStatus?][] = [['Pezzi', quantity], ['In attesa di esito', counts.awaitingOutcome], ['Accettati', counts.accepted, 'ACCEPTED'],
    ['Respinti', counts.rejected, 'REJECTED'], ['In rilavorazione', counts.inRework, 'IN_REWORK'], ['Da riverificare', counts.awaitingReinspection, 'AWAITING_REINSPECTION']];
  // Il segno compare solo se ci sono pezzi in quello stato: uno zero non richiede attenzione.
  return <dl className={styles.counts}>{items.map(([label, value, status]) => <div key={label} className={status && value > 0 ? tones[status] : undefined}>
    <dt>{label}</dt><dd>{status && value > 0 && <Mark status={status} />}{italian(String(value))}</dd></div>)}</dl>;
}
function Reworks({ piece }: { piece: PieceOutcome }) {
  if (piece.reworks.length === 0) return null;
  return <div className={styles.history}><p>{piece.reworks.length === 1 ? 'Rilavorazione' : 'Rilavorazioni'}</p>
    <ul aria-label={`Rilavorazioni di ${piece.pieceId}`}>{piece.reworks.map(rework => <li key={rework.reworkId}>Dopo la verifica {rework.inspectionNumber}: decisa il <Instant value={rework.requestedAt} />
      {rework.completedAt ? <>, completata il <Instant value={rework.completedAt} /></> : ', da completare'}</li>)}</ul></div>;
}
// Produzione riceve il codice da Qualità senza interpretarlo: uno sconosciuto si mostra com'è.
const defectName = (code: string) => Object.hasOwn(defectLabels, code) ? defectLabels[code as keyof typeof defectLabels] : undefined;
function PieceItem({ piece, busy, opener, onDecide, onComplete, children }: { piece: PieceOutcome; busy: boolean; opener?: Ref<HTMLButtonElement>; onDecide: () => void; onComplete: () => void; children?: ReactNode }) {
  const name = <span className={detail.hidden}>di {piece.pieceId}</span>;
  return <li><div className={styles.piece}><h4>{piece.pieceId}</h4>
    <p>Verifica {piece.inspectionNumber}: {piece.outcome === 'ACCEPTED' ? 'accettato' : 'respinto'} il <Instant value={piece.inspectedAt} /></p>
    {piece.defectCode && <p className={styles.defect}>Difetto: {defectName(piece.defectCode) && <strong>{defectName(piece.defectCode)} </strong>}<code>{piece.defectCode}</code></p>}
    <Reworks piece={piece} /></div>
    {piece.status === 'REJECTED' && <button className={`${home.primary} ${styles.action}`} disabled={busy} onClick={onDecide}>Decidi la rilavorazione {name}</button>}
    {piece.status === 'IN_REWORK' && <button ref={opener} className={`${styles.action} ${styles.complete}`} disabled={busy} onClick={onComplete}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.6 6.4 12 13 4.6" /></svg><span>Completa la rilavorazione {name}</span></button>}
    {children}</li>;
}
const openGroups: [Exclude<OutcomeStatus, 'ACCEPTED'>, string][] = [['REJECTED', 'Respinti, da decidere'], ['IN_REWORK', 'In rilavorazione'], ['AWAITING_REINSPECTION', 'Rilavorati, in attesa della nuova verifica']];
function GroupTitle({ status, title, total }: { status: OutcomeStatus; title: string; total: number }) {
  return <h3><Mark status={status} />{title} <span className={styles.total}>{italian(String(total))}</span></h3>;
}
/** La conferma aperta non vale più: lo si dice, e chi la stava leggendo ritrova qui il focus. */
function ConfirmLapsed({ pieceId }: { pieceId: string }) {
  const box = useRef<HTMLDivElement>(null); useEffect(() => focusIfLost(box.current), []);
  return <div className={`${styles.outcome} ${styles.lapsed}`}><div ref={box} tabIndex={-1} role="status"><h2>Conferma chiusa</h2>
    <p>Nel frattempo la situazione di {pieceId} è cambiata. Da questa conferma non è stato inviato nulla.</p></div></div>;
}
function OutcomesPage({ orderId }: { orderId: string }) {
  const api = useProductionApi(); const read = useCallback((signal: AbortSignal) => readQuality(api, orderId, signal), [api, orderId]);
  const reading = useReader({ read, periodic: true, finished }); const command = useCommand<WorkOrderQuality, PieceOutcome>(reading);
  const [asked, setAsked] = useState<{ pieceId: string; inspectionNumber: number }>(); const [lapsed, setLapsed] = useState<string>(); const confirmBox = useMovingBox();
  // Il pulsante del pezzo in conferma, se è nella pagina mostrata; altrimenti il focus torna alle pagine del suo gruppo.
  const opener = useRef<HTMLButtonElement>(null); const pages = useRef<HTMLElement>(null);
  const [place, setPlace] = useState<string>(); const box = useMovingBox();
  const quality = reading.data; const busy = !!command.stage;
  // La conferma vale solo finché il pezzo è ancora nella rilavorazione mostrata.
  const target = asked && quality?.pieces.find(piece => piece.pieceId === asked.pieceId && piece.status === 'IN_REWORK' && piece.inspectionNumber === asked.inspectionNumber);
  // Si cancella anche la richiesta: una lettura successiva non deve riaprirla.
  if (asked && quality && !target) { setAsked(undefined); setLapsed(asked.pieceId); }
  function ask(piece?: PieceOutcome) { setLapsed(undefined); setAsked(piece && { pieceId: piece.pieceId, inspectionNumber: piece.inspectionNumber }); }
  function cancel() { (opener.current ?? pages.current)?.focus(); ask(); }
  function run(pieceId: string, next: Command<WorkOrderQuality, PieceOutcome>) { if (busy) return; ask(); setPlace(pieceId); void command.run(next); }
  const ordered = byUrgency(quality?.pieces ?? []); const inState = (status: OutcomeStatus) => ordered.filter(piece => piece.status === status); const accepted = inState('ACCEPTED');
  const followed = target?.pieceId ?? lapsed; const confirmPlace = <BoxPlace box={confirmBox} reveal />;
  const item = (piece: PieceOutcome) => <PieceItem key={piece.pieceId} piece={piece} busy={busy} opener={target === piece ? opener : undefined}
    onDecide={() => run(piece.pieceId, decisionCommand(api, orderId, piece.pieceId, piece.inspectionNumber))}
    onComplete={() => ask(piece)}>
    {/* Fra gli accettati, di solito richiusi, avvisi ed esito non si vedrebbero: restano sopra gli elenchi. */}
    {followed === piece.pieceId && piece.status !== 'ACCEPTED' && confirmPlace}
    {place === piece.pieceId && piece.status !== 'ACCEPTED' && <BoxPlace box={box} />}</PieceItem>;
  return <div className={detail.page}>
    <div className={detail.heading}><h1>{quality ? <><small>Esiti e rilavorazioni</small> <span>{quality.workOrderCode}</span></> : 'Esiti e rilavorazioni'}</h1>
      <div className={detail.links}><Link className={detail.secondary} to={orderPath(orderId)}>Torna alla commessa</Link><Link className={detail.secondary} to={planPath(orderId)}>Lavorazioni</Link></div></div>
    <div className={styles.overview}><div className={styles.reading}><PageStatus reading={reading} service="Produzione" busy={busy} /></div>{quality && <Counts quality={quality} />}</div>
    {quality?.closable && <div role="status" className={styles.closable}><Mark status="ACCEPTED" /><h2>Commessa chiudibile</h2><p>Tutti i pezzi sono accettati. È un avviso: la chiusura non si registra da qui.</p></div>}
    {quality && <section className={styles.pieces} aria-labelledby="pieces-title"><h2 id="pieces-title">Pezzi con un esito</h2>
      {!quality.closable && <p className={detail.hint}>I dati passano da un servizio all’altro in qualche secondo: un esito compare qui dopo la verifica in Qualità, e un pezzo rilavorato torna da riverificare in Qualità dopo il completamento. La pagina si aggiorna da sola.</p>}
      <BoxHome box={confirmBox}>{target ? <div className={styles.confirm}><ConfirmBox key={target.pieceId} title={`Confermi la fine della rilavorazione di ${target.pieceId}?`} confirm="Conferma completamento" onCancel={cancel}
        onConfirm={() => run(target.pieceId, reworkCompletionCommand(api, orderId, target.pieceId, target.inspectionNumber))}>
        <p>Riguarda il respingimento alla verifica {target.inspectionNumber}. È definitivo: il pezzo torna in Qualità per una nuova verifica.</p></ConfirmBox></div> : lapsed && <ConfirmLapsed key={lapsed} pieceId={lapsed} />}</BoxHome>
      <BoxHome box={box}>{command.command && <div className={`${styles.outcome} ${command.outcome?.kind === 'refused' ? styles.refused : ''}`}><CommandOutcome view={command} service="Produzione" /></div>}</BoxHome>
      {ordered.length === 0 && <p className={styles.empty}>Nessun esito ricevuto da Qualità.</p>}
      {openGroups.map(([status, title]) => ({ status, title, items: inState(status) })).filter(({ items }) => items.length > 0).map(({ status, title, items }) =>
        <div key={status} className={`${styles.group} ${tones[status]}`}><GroupTitle status={status} title={title} total={items.length} />
          <Paged items={items} label={title} render={item} followed={items.find(piece => piece.pieceId === followed)} aside={confirmPlace} pages={status === 'IN_REWORK' ? pages : undefined} /></div>)}
      {accepted.length > 0 && <details className={`${styles.group} ${styles.accepted}`}><summary><GroupTitle status="ACCEPTED" title="Accettati" total={accepted.length} /></summary>
        <Paged items={accepted} label="Accettati" render={item} /></details>}
    </section>}
  </div>;
}
export function WorkOrderOutcomes() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <div className={`${detail.page} ${styles.invalid}`}><InvalidLink to="/commesse" label="Torna alla ricerca" /></div>;
  return <RequireSession><OutcomesPage key={orderId} orderId={orderId} /></RequireSession>;
}
