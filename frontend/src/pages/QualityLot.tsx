import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { readLot } from '../api/inspections';
import { useQualityApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { Instant } from '../components/Instant';
import { LastInspectionLine, LotNotOpen } from '../components/LotParts';
import { LotMark, LotSummary } from '../components/LotSummary';
import { PageStatus } from '../components/PageStatus';
import { Paged } from '../components/Paged';
import arrow from '../design/assets/arrow.svg';
import { lastInspection } from '../inspections/last';
import { allAccepted, lotRange, statusLabels, type Lot, type PieceSummary } from '../inspections/model';
import { chosenNumber, firstNeverInspected, pieceId } from '../pieces/identity';
import { useReader } from '../reading/useReader';
import { isOrderId, lotsPath, piecePath } from '../routing';
import { italian } from '../workOrders/presentation';
import { InvalidLink } from './InvalidLink';
import shared from './Shared.module.css';
import styles from './QualityLot.module.css';
const marks = { ACCEPTED: 'accepted', REJECTED: 'rejected', AWAITING_REINSPECTION: 'again' } as const;
const Total = ({ value }: { value: number }) => <span className={styles.total}>{italian(String(value))}</span>;
/** Il collegamento è uno solo, sull'ID del pezzo, e copre tutta la riga. */
function PieceLink({ orderId, piece }: { orderId: string; piece: PieceSummary }) {
  return <div className={styles.piece}><Link to={piecePath(orderId, piece.pieceId)}>{piece.pieceId}</Link><p>{statusLabels[piece.status]} · verifiche: {piece.inspectionCount}</p></div>;
}
function PieceChoice({ lot, orderId }: { lot: Lot; orderId: string }) {
  // Finché la persona non scrive, il campo segue la proposta; poi una rilettura non lo cambia più.
  const [typed, setTyped] = useState<string>(); const [checked, setChecked] = useState(false);
  const input = useRef<HTMLInputElement>(null); const navigate = useNavigate(); const location = useLocation();
  const range = lotRange(lot)!; const proposed = firstNeverInspected(range, lot.pieces);
  const value = typed ?? (proposed === undefined ? '' : String(proposed)); const number = chosenNumber(range, value);
  const id = number === undefined ? undefined : pieceId(range, number); const known = lot.pieces.find(piece => piece.pieceId === id);
  const error = checked && !id;
  function open(event: FormEvent) {
    event.preventDefault(); setChecked(true);
    if (id) void navigate(piecePath(orderId, id), { state: location.state }); else input.current?.focus();
  }
  return <form className={styles.group} onSubmit={open} noValidate aria-labelledby="choice-title"><h2 id="choice-title">Scegli un pezzo</h2>
    <div className={styles.choice}><label htmlFor="piece-number">Numero del pezzo</label>
      <input ref={input} id="piece-number" inputMode="numeric" autoComplete="off" value={value} aria-invalid={error} aria-describedby={`piece-help${error ? ' piece-error' : ''}`}
        onChange={event => { setTyped(event.target.value); setChecked(false); }} />
      <p id="piece-help" className={shared.hint}>Da 1 a {lot.quantity}. {id && <>Pezzo <strong>{id}</strong>{known ? `: già verificato, ${statusLabels[known.status].toLowerCase()}` : ': mai verificato'}.</>}</p>
      {error && <p id="piece-error" className={styles.error}>Inserisci un numero intero da 1 a {lot.quantity}.</p>}
      <button className={`${shared.primary} ${shared.action}`} type="submit">Apri {id ?? 'il pezzo'}</button></div></form>;
}
function LotPage({ orderId }: { orderId: string }) {
  const api = useQualityApi(); const location = useLocation();
  const read = useCallback((signal: AbortSignal) => readLot(api, orderId, signal), [api, orderId]);
  const reading = useReader({ read, periodic: true, finished: allAccepted }); const lot = reading.data;
  const last = lastInspection(location.state); const notOpen = reading.error instanceof ApiError && reading.error.code === 'LOT_NOT_FOUND';
  const again = lot?.pieces.filter(piece => piece.status === 'AWAITING_REINSPECTION') ?? [];
  return <div className={shared.page}>
    <div className={shared.heading}><h1>{lot ? <><small>Lotto</small> <span>{lot.workOrderCode}</span></> : 'Lotto'}</h1>
      <div className={shared.links}><Link className={shared.secondary} to={lotsPath}>Tutti i lotti</Link></div></div>
    <div className={shared.overview}><div className={shared.reading}><PageStatus reading={reading} service="Qualità" busy={false} expected={notOpen} /></div>
      {lot && <p className={`${shared.about} ${styles.about}`}>Aperto il <Instant value={lot.openedAt} /> · pezzi da {lot.firstPieceId} a {lot.lastPieceId}</p>}</div>
    {notOpen && <div className={styles.waiting}><LotNotOpen /></div>}
    {last && <div className={styles.last}><LotMark kind={last.outcome === 'ACCEPTED' ? 'accepted' : 'rejected'} /><LastInspectionLine last={last} /></div>}
    {lot && <><div><LotSummary counts={lot.counts} quantity={lot.quantity} /></div>
      {allAccepted(lot) ? <div className={styles.accepted}><LotMark kind="accepted" /><p>Tutti i pezzi del lotto sono accettati.</p></div> : <div className={styles.work}>
        <section className={`${styles.group} ${again.length > 0 ? styles.again : ''}`} aria-labelledby="again-title"><h2 id="again-title">{again.length > 0 && <LotMark kind="again" />}Da riverificare {again.length > 0 && <Total value={again.length} />}</h2>
          {again.length > 0 ? <Paged items={again} label="Pezzi da riverificare" render={piece => <li key={piece.pieceId} className={styles.todo}><PieceLink orderId={orderId} piece={piece} />
            <span className={`${shared.secondary} ${styles.open}`} aria-hidden="true">Apri la verifica<img src={arrow} alt="" /></span></li>} /> : <p>Nessun pezzo da riverificare.</p>}
          {lot.counts.rejected > 0 && <p className={shared.hint}>{lot.counts.rejected === 1 ? 'Un pezzo respinto attende' : `${italian(String(lot.counts.rejected))} pezzi respinti attendono`} la rilavorazione. Quando Produzione la completa, il pezzo torna qui dopo qualche secondo.</p>}</section>
        <PieceChoice lot={lot} orderId={orderId} /></div>}
      {lot.pieces.length > 0 && <section className={`${styles.group} ${styles.done}`} aria-labelledby="done-title"><h2 id="done-title">Pezzi già verificati <Total value={lot.pieces.length} /></h2>
        <Paged items={lot.pieces} label="Pezzi già verificati" render={piece => <li key={piece.pieceId}><LotMark kind={marks[piece.status]} /><PieceLink orderId={orderId} piece={piece} /><img src={arrow} alt="" /></li>} /></section>}</>}
  </div>;
}
export function QualityLot() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <div className={`${shared.page} ${styles.invalid}`}><InvalidLink to={lotsPath} label="Torna ai lotti" /></div>;
  return <RequireSession><LotPage key={orderId} orderId={orderId} /></RequireSession>;
}
