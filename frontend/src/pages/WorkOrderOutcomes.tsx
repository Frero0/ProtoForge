import { useCallback, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { readQuality } from '../api/reworks';
import { useProductionApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { ConfirmBox } from '../components/ConfirmBox';
import { PageStatus } from '../components/PageStatus';
import { Paged } from '../components/Paged';
import { instant } from '../components/instants';
import { useReader } from '../reading/useReader';
import { decisionCommand, reworkCompletionCommand } from '../rework/commands';
import { byUrgency, outcomeStatusLabels, type PieceOutcome, type WorkOrderQuality } from '../rework/model';
import { isOrderId, orderPath, planPath } from '../routing';
import { InvalidLink } from './InvalidLink';
import styles from './WorkOrders.module.css';
const finished = (quality: WorkOrderQuality) => quality.closable;
function Counts({ quality: { counts, quantity } }: { quality: WorkOrderQuality }) {
  return <dl className={styles.counts}><div><dt>Pezzi</dt><dd>{quantity}</dd></div><div><dt>In attesa di esito</dt><dd>{counts.awaitingOutcome}</dd></div><div><dt>Accettati</dt><dd>{counts.accepted}</dd></div>
    <div><dt>Respinti</dt><dd>{counts.rejected}</dd></div><div><dt>In rilavorazione</dt><dd>{counts.inRework}</dd></div><div><dt>Da riverificare</dt><dd>{counts.awaitingReinspection}</dd></div></dl>;
}
function PieceItem({ piece, busy, onDecide, onComplete }: { piece: PieceOutcome; busy: boolean; onDecide: () => void; onComplete: () => void }) {
  return <li><h3>{piece.pieceId} · {outcomeStatusLabels[piece.status]}</h3>
    <p>Verifica {piece.inspectionNumber}: {piece.outcome === 'ACCEPTED' ? 'accettato' : 'respinto'}{piece.defectCode && <> · difetto <code>{piece.defectCode}</code></>} · {instant(piece.inspectedAt)}</p>
    {piece.reworks.length > 0 && <ul aria-label={`Rilavorazioni di ${piece.pieceId}`}>{piece.reworks.map(rework => <li key={rework.reworkId}>Dopo la verifica {rework.inspectionNumber}: decisa il {instant(rework.requestedAt)}
      {rework.completedAt ? `, completata il ${instant(rework.completedAt)}` : ', da completare'}</li>)}</ul>}
    {piece.status === 'REJECTED' && <button disabled={busy} onClick={onDecide}>Decidi la rilavorazione di {piece.pieceId}</button>}
    {piece.status === 'IN_REWORK' && <button disabled={busy} onClick={onComplete}>Completa la rilavorazione di {piece.pieceId}</button>}</li>;
}
function OutcomesPage({ orderId }: { orderId: string }) {
  const api = useProductionApi(); const read = useCallback((signal: AbortSignal) => readQuality(api, orderId, signal), [api, orderId]);
  const reading = useReader({ read, periodic: true, finished }); const command = useCommand<WorkOrderQuality, PieceOutcome>(reading);
  const [asked, setAsked] = useState<{ pieceId: string; inspectionNumber: number }>(); const opener = useRef<HTMLElement | null>(null);
  const quality = reading.data; const busy = !!command.stage;
  // La conferma vale solo finché il pezzo è ancora nella rilavorazione mostrata.
  const target = asked && quality?.pieces.find(piece => piece.pieceId === asked.pieceId && piece.status === 'IN_REWORK' && piece.inspectionNumber === asked.inspectionNumber);
  return <section className={styles.page}><h1>Esiti{quality && ` di ${quality.workOrderCode}`}</h1>
    <div className={styles.actions}><Link to={orderPath(orderId)}>Torna alla commessa</Link><Link to={planPath(orderId)}>Lavorazioni</Link></div>
    <PageStatus reading={reading} service="Produzione" periodic busy={busy} /><CommandOutcome view={command} service="Produzione" />
    {quality && <><Counts quality={quality} />
      {quality.closable && <div role="status" className={styles.success}><h2>Commessa chiudibile</h2><p>Tutti i pezzi sono accettati. È un avviso: la chiusura non si registra da qui.</p></div>}
      {!quality.closable && <p>I dati passano da un servizio all’altro in qualche secondo: un esito compare qui dopo la verifica in Qualità, e un pezzo rilavorato torna da riverificare in Qualità dopo il completamento. La pagina si aggiorna da sola.</p>}
      {target && <ConfirmBox title={`Confermi la fine della rilavorazione di ${target.pieceId}?`} confirm="Conferma completamento" onCancel={() => { setAsked(undefined); opener.current?.focus(); }}
        onConfirm={() => { setAsked(undefined); void command.run(reworkCompletionCommand(api, orderId, target.pieceId, target.inspectionNumber)); }}>
        <p>Riguarda il respingimento alla verifica {target.inspectionNumber}. È definitivo: il pezzo torna in Qualità per una nuova verifica.</p></ConfirmBox>}
      <section className={styles.group} aria-labelledby="pieces-title"><h2 id="pieces-title">Pezzi con un esito</h2>
        {quality.pieces.length === 0 ? <p>Nessun esito ricevuto da Qualità.</p> : <Paged items={byUrgency(quality.pieces)} label="Pezzi con un esito" render={piece => <PieceItem key={piece.pieceId} piece={piece} busy={busy}
          onDecide={() => { setAsked(undefined); void command.run(decisionCommand(api, orderId, piece.pieceId, piece.inspectionNumber)); }}
          onComplete={() => { opener.current = document.activeElement as HTMLElement | null; setAsked({ pieceId: piece.pieceId, inspectionNumber: piece.inspectionNumber }); }} />} />}</section></>}
  </section>;
}
export function WorkOrderOutcomes() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <InvalidLink to="/commesse" label="Torna alla ricerca" />;
  return <RequireSession><OutcomesPage key={orderId} orderId={orderId} /></RequireSession>;
}
