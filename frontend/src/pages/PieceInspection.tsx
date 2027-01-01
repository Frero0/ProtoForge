import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { readLot, readPiece } from '../api/inspections';
import { useQualityApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { emptyDraft, InspectionForm, type Draft } from '../components/InspectionForm';
import { Instant } from '../components/Instant';
import { LastInspectionLine, LotAccepted, LotNotOpen } from '../components/LotParts';
import { LotMark, LotSummary } from '../components/LotSummary';
import { PageStatus } from '../components/PageStatus';
import { SpecificationPanel, useSpecification } from '../components/SpecificationPanel';
import { inspectionCommand, type PieceState } from '../inspections/commands';
import { lastInspection, type LastInspection } from '../inspections/last';
import { allAccepted, defectLabels, nextPiece, outcomeLabels, statusLabels, type Piece, type PieceStatus } from '../inspections/model';
import { useReader } from '../reading/useReader';
import { isOrderId, isPieceId, lotPath, lotsPath, piecePath } from '../routing';
import { InvalidLink } from './InvalidLink';
import shared from './Shared.module.css';
import styles from './PieceInspection.module.css';
const finished = ({ lot }: PieceState) => allAccepted(lot);
const looks: Partial<Record<PieceStatus, 'accepted' | 'rejected' | 'again'>> = { ACCEPTED: 'accepted', REJECTED: 'rejected', AWAITING_REINSPECTION: 'again' };
function Status({ status }: { status: PieceStatus }) {
  const look = looks[status];
  return <p className={`${shared.status} ${look ? styles[look] : ''}`}>{look && <LotMark kind={look} />}<span>Stato:</span> <strong>{statusLabels[status]}</strong></p>;
}
function History({ piece }: { piece: Piece }) {
  return <section className={`${shared.panel} ${shared.history} ${styles.history}`} aria-labelledby="history-title"><h2 id="history-title">Storico delle verifiche</h2>
    {piece.inspections.length === 0 ? <p className={shared.hint}>Nessuna verifica registrata.</p> : <ol>{piece.inspections.map(item => <li key={item.inspectionNumber} value={item.inspectionNumber}>
      <LotMark kind={item.outcome === 'ACCEPTED' ? 'accepted' : 'rejected'} /><div><p className={shared.when}>Verifica {item.inspectionNumber} · <Instant value={item.inspectedAt} /></p>
        <strong>{item.outcome === 'ACCEPTED' ? 'Accettato' : 'Respinto'}</strong>{item.defectCode && ` · ${defectLabels[item.defectCode]}`}{item.notes && <p className={shared.notes}>{item.notes}</p>}</div></li>)}</ol>}</section>;
}
function PiecePage({ orderId, pieceId }: { orderId: string; pieceId: string }) {
  const api = useQualityApi(); const location = useLocation();
  // Il lotto serve a proporre il pezzo successivo e a sapere se è tutto accettato.
  const read = useCallback(async (signal: AbortSignal): Promise<PieceState> => ({ piece: await readPiece(api, orderId, pieceId, signal), lot: await readLot(api, orderId, signal) }), [api, orderId, pieceId]);
  const reading = useReader({ read, periodic: true, finished }); const command = useCommand<PieceState, Piece>(reading);
  const [draft, setDraft] = useState<Draft>(); const sent = useRef<LastInspection | undefined>(undefined);
  const confirmed = command.outcome?.kind === 'confirmed';
  useEffect(() => { if (confirmed) setDraft(undefined); }, [confirmed]);
  // Senza lotto Qualità non chiederebbe nulla a Produzione: si aspetta la prima lettura riuscita del pezzo.
  const specification = useSpecification(orderId, reading.data !== undefined);
  const { data, error } = reading; const piece = data?.piece; const next = piece?.nextInspectionNumber ?? null;
  const notOpen = error instanceof ApiError && error.code === 'LOT_NOT_FOUND'; const busy = !!command.stage;
  // Una bozza già confermata sparisce; una compilata per un altro numero resta, ma non si può inviare.
  const live = confirmed && draft?.number === sent.current?.inspectionNumber ? undefined : draft;
  const shown = live ?? (next === null ? undefined : emptyDraft(next)); const stale = !!live && live.number !== next && !busy;
  const last = confirmed ? sent.current : lastInspection(location.state);
  const proposal = data && nextPiece(data.lot); const other = proposal?.pieceId !== pieceId ? proposal : undefined;
  const nextLink = other && <Link className={`${shared.primary} ${shared.action}`} to={piecePath(orderId, other.pieceId)} state={{ lastInspection: last }}>{other.reinspection ? 'Riverifica' : 'Verifica'} {other.pieceId}</Link>;
  // L'invio si annuncia sotto il pulsante: se lì non c'è posto, la pagina scorre quanto basta a mostrarlo.
  const place = useRef<HTMLDivElement>(null); useEffect(() => { if (busy) place.current?.scrollIntoView?.({ block: 'nearest' }); }, [busy]);
  const tone = confirmed ? shared.registered : command.outcome?.kind === 'refused' ? shared.refused : command.outcome ? shared.unclear : '';
  const outcome = command.command && <div key="outcome" ref={place} className={`${shared.report} ${tone}`}><CommandOutcome view={command} service="Qualità">
    {last && <p className={`${styles.result} ${last.outcome === 'ACCEPTED' ? styles.accepted : styles.rejected}`}><LotMark kind={last.outcome === 'ACCEPTED' ? 'accepted' : 'rejected'} />
      <span><small>Esito della verifica {last.inspectionNumber}</small> Pezzo {outcomeLabels[last.outcome]}</span></p>}{nextLink && <p className={styles.follow}>{nextLink}</p>}</CommandOutcome></div>;
  const form = shown && <InspectionForm key="form" pieceId={pieceId} draft={shown} busy={busy} stale={stale} onChange={setDraft} onSubmit={report => {
    setDraft(shown); sent.current = { pieceId, inspectionNumber: shown.number, outcome: report.outcome };
    void command.run(inspectionCommand(api, orderId, pieceId, shown.number, report)); }} />;
  const work = piece && data && <div className={`${shared.work} ${styles.work}`}>
    {/* Se l'esito del comando ha già annunciato il cambiamento, un secondo annuncio sarebbe un doppione. */}
    {stale && live && <div role={command.outcome && !confirmed ? undefined : 'alert'} className={shared.changed}><h2>Il pezzo è cambiato</h2>
      <p>Il modulo è compilato per la verifica {live.number}, che non è più quella attesa. {next === null ? `Stato attuale: ${statusLabels[piece.status].toLowerCase()}.` : `Ora è attesa la verifica ${next}.`} Leggi lo storico e decidi di nuovo.</p>
      <div className={shared.links}>{next !== null && <button className={`${shared.primary} ${shared.action}`} onClick={() => setDraft({ ...live, number: next })}>Usa il modulo per la verifica {next}</button>}
        <button className={shared.secondary} onClick={() => setDraft(undefined)}>Scarta il modulo</button></div></div>}
    {/* Sempre allo stesso posto: spostarlo ripeterebbe il suo avviso e toglierebbe il focus a «Riprova». */}
    <SpecificationPanel reading={specification} />
    {/* Un esito confermato precede il modulo di un'eventuale verifica successiva; gli altri stanno sotto il pulsante che li ha prodotti. */}
    {confirmed ? [outcome, form] : [form, outcome]}
    {allAccepted(data.lot) && <LotAccepted />}
    {piece.status === 'REJECTED' && <p className={styles.waiting}>La rilavorazione la decide Produzione. Quando è completata, il pezzo torna da riverificare dopo qualche secondo, con lo stesso ID.</p>}
    {!confirmed && next === null && nextLink && <section className={shared.panel} aria-labelledby="next-title"><h2 id="next-title">Prossimo pezzo</h2><p className={styles.next}>{nextLink}</p></section>}</div>;
  const history = piece && <History piece={piece} />; const historyFirst = !!shown && !!piece?.inspections.length;
  return <div className={shared.page}>
    <div className={shared.heading}><div><h1><small>Pezzo</small> <span>{pieceId}</span></h1>{piece && <Status status={piece.status} />}</div>
      <div className={shared.links}><Link className={shared.secondary} to={lotPath(orderId)} state={{ lastInspection: last }}>Torna al lotto</Link></div></div>
    <div className={shared.overview}><div className={`${shared.reading} ${shared.loading}`}><PageStatus reading={reading} service="Qualità" busy={busy} expected={notOpen} /></div>
      {data && <section className={`${shared.about} ${styles.lot}`} aria-labelledby="lot-title"><h2 id="lot-title">Lotto {data.lot.workOrderCode}</h2><LotSummary counts={data.lot.counts} quantity={data.lot.quantity} compact /></section>}</div>
    {notOpen && <LotNotOpen />}
    {!confirmed && <LastInspectionLine last={last} />}
    {/* In una riverifica lo storico si legge prima del modulo; su due colonne resta comunque a destra. Cambia posto lo storico, non il lavoro in corso. */}
    {piece && <div className={`${shared.columns} ${styles.columns}`}>{historyFirst && history}{work}{!historyFirst && history}</div>}
  </div>;
}
export function PieceInspection() {
  const { orderId, pieceId } = useParams();
  if (!isOrderId(orderId) || !isPieceId(pieceId)) return <InvalidLink to={isOrderId(orderId) ? lotPath(orderId) : lotsPath} label="Torna ai lotti" />;
  return <RequireSession><PiecePage key={`${orderId}/${pieceId}`} orderId={orderId} pieceId={pieceId} /></RequireSession>;
}
