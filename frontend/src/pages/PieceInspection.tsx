import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { readLot, readPiece } from '../api/inspections';
import { useQualityApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { emptyDraft, InspectionForm, type Draft } from '../components/InspectionForm';
import { LastInspectionLine, LotCountList, LotNotOpen } from '../components/LotParts';
import { PageStatus } from '../components/PageStatus';
import { instant } from '../components/instants';
import { inspectionCommand, type PieceState } from '../inspections/commands';
import { lastInspection, type LastInspection } from '../inspections/last';
import { allAccepted, defectLabels, nextPiece, statusLabels, type Piece } from '../inspections/model';
import { useReader } from '../reading/useReader';
import { isOrderId, isPieceId, lotPath, lotsPath, piecePath } from '../routing';
import { InvalidLink } from './InvalidLink';
import styles from './WorkOrders.module.css';
const finished = ({ lot }: PieceState) => allAccepted(lot);
function History({ piece }: { piece: Piece }) {
  return <section className={styles.group} aria-labelledby="history-title"><h2 id="history-title">Storico delle verifiche</h2>
    {piece.inspections.length === 0 ? <p>Nessuna verifica registrata.</p> : <ol className={styles.operations}>{piece.inspections.map(item => <li key={item.inspectionNumber} value={item.inspectionNumber}>
      <strong>{item.outcome === 'ACCEPTED' ? 'Accettato' : 'Respinto'}</strong>{item.defectCode && ` · ${defectLabels[item.defectCode]}`} · {instant(item.inspectedAt)}{item.notes && <p>{item.notes}</p>}</li>)}</ol>}</section>;
}
function PiecePage({ orderId, pieceId }: { orderId: string; pieceId: string }) {
  const api = useQualityApi(); const location = useLocation();
  // Il lotto serve a proporre il pezzo successivo e a sapere se è tutto accettato.
  const read = useCallback(async (signal: AbortSignal): Promise<PieceState> => ({ piece: await readPiece(api, orderId, pieceId, signal), lot: await readLot(api, orderId, signal) }), [api, orderId, pieceId]);
  const reading = useReader({ read, periodic: true, finished }); const command = useCommand<PieceState, Piece>(reading);
  const [draft, setDraft] = useState<Draft>(); const sent = useRef<LastInspection | undefined>(undefined);
  const confirmed = command.outcome?.kind === 'confirmed';
  useEffect(() => { if (confirmed) setDraft(undefined); }, [confirmed]);
  const { data, error } = reading; const piece = data?.piece; const next = piece?.nextInspectionNumber ?? null;
  const notOpen = error instanceof ApiError && error.code === 'LOT_NOT_FOUND'; const busy = !!command.stage;
  // Una bozza già confermata sparisce; una compilata per un altro numero resta, ma non si può inviare.
  const live = confirmed && draft?.number === sent.current?.inspectionNumber ? undefined : draft;
  const shown = live ?? (next === null ? undefined : emptyDraft(next)); const stale = !!live && live.number !== next && !busy;
  const last = confirmed ? sent.current : lastInspection(location.state);
  const proposal = data && nextPiece(data.lot); const other = proposal?.pieceId !== pieceId ? proposal : undefined;
  const nextLink = other && <Link className="button" to={piecePath(orderId, other.pieceId)} state={{ lastInspection: last }}>{other.reinspection ? 'Riverifica' : 'Verifica'} {other.pieceId}</Link>;
  return <section className={styles.page}><h1>Pezzo {pieceId}</h1>
    <div className={styles.actions}><Link to={lotPath(orderId)} state={{ lastInspection: last }}>Torna al lotto</Link></div>
    {!confirmed && <LastInspectionLine last={last} />}
    <PageStatus reading={reading} service="Qualità" periodic busy={busy} expected={notOpen} />{notOpen && <LotNotOpen />}
    <CommandOutcome view={command} service="Qualità">{nextLink && <p>{nextLink}</p>}</CommandOutcome>
    {piece && data && <><p>Stato: <strong>{statusLabels[piece.status]}</strong></p>
      {allAccepted(data.lot) && <p className={styles.success}>Tutti i pezzi del lotto sono accettati.</p>}
      {piece.status === 'REJECTED' && <p>La rilavorazione la decide Produzione. Quando è completata, il pezzo torna da riverificare dopo qualche secondo, con lo stesso ID.</p>}
      {/* Se l'esito del comando ha già annunciato il cambiamento, un secondo annuncio sarebbe un doppione. */}
      {stale && live && <div role={command.outcome && !confirmed ? undefined : 'alert'} className={styles.warning}><h2>Il pezzo è cambiato</h2>
        <p>Il modulo è compilato per la verifica {live.number}, che non è più quella attesa. {next === null ? `Stato attuale: ${statusLabels[piece.status].toLowerCase()}.` : `Ora è attesa la verifica ${next}.`} Leggi lo storico e decidi di nuovo.</p>
        <div className={styles.actions}>{next !== null && <button onClick={() => setDraft({ ...live, number: next })}>Usa il modulo per la verifica {next}</button>}
          <button className={styles.quiet} onClick={() => setDraft(undefined)}>Scarta il modulo</button></div></div>}
      {shown && <InspectionForm pieceId={pieceId} draft={shown} busy={busy} stale={stale} onChange={setDraft} onSubmit={report => {
        setDraft(shown); sent.current = { pieceId, inspectionNumber: shown.number, outcome: report.outcome };
        void command.run(inspectionCommand(api, orderId, pieceId, shown.number, report)); }} />}
      {!confirmed && next === null && nextLink && <p>{nextLink}</p>}
      <History piece={piece} />
      <section className={styles.group} aria-labelledby="lot-title"><h2 id="lot-title">Lotto {data.lot.workOrderCode}</h2><LotCountList counts={data.lot.counts} quantity={data.lot.quantity} /></section></>}
  </section>;
}
export function PieceInspection() {
  const { orderId, pieceId } = useParams();
  if (!isOrderId(orderId) || !isPieceId(pieceId)) return <InvalidLink to={isOrderId(orderId) ? lotPath(orderId) : lotsPath} label="Torna ai lotti" />;
  return <RequireSession><PiecePage key={`${orderId}/${pieceId}`} orderId={orderId} pieceId={pieceId} /></RequireSession>;
}
