import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { readLot } from '../api/inspections';
import { useQualityApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { LastInspectionLine, LotCountList, LotNotOpen } from '../components/LotParts';
import { PageStatus } from '../components/PageStatus';
import { Paged } from '../components/Paged';
import { instant } from '../components/instants';
import { lastInspection } from '../inspections/last';
import { allAccepted, lotRange, statusLabels, type Lot, type PieceSummary } from '../inspections/model';
import { chosenNumber, firstNeverInspected, pieceId } from '../pieces/identity';
import { useReader } from '../reading/useReader';
import { isOrderId, lotsPath, piecePath } from '../routing';
import { InvalidLink } from './InvalidLink';
import styles from './WorkOrders.module.css';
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
    <div className={styles.field}><label htmlFor="piece-number">Numero del pezzo</label>
      <input ref={input} id="piece-number" inputMode="numeric" autoComplete="off" value={value} aria-invalid={error} aria-describedby={`piece-help${error ? ' piece-error' : ''}`}
        onChange={event => { setTyped(event.target.value); setChecked(false); }} />
      <p id="piece-help" className={styles.hint}>Da 1 a {lot.quantity}. {id && <>Pezzo <strong>{id}</strong>{known ? `: già verificato, ${statusLabels[known.status].toLowerCase()}` : ': mai verificato'}.</>}</p>
      {error && <p id="piece-error" className={styles.fieldError}>Inserisci un numero intero da 1 a {lot.quantity}.</p>}</div>
    <div className={styles.actions}><button type="submit">Apri {id ?? 'il pezzo'}</button></div></form>;
}
function LotPage({ orderId }: { orderId: string }) {
  const api = useQualityApi(); const location = useLocation();
  const read = useCallback((signal: AbortSignal) => readLot(api, orderId, signal), [api, orderId]);
  const reading = useReader({ read, periodic: true, finished: allAccepted }); const lot = reading.data;
  const notOpen = reading.error instanceof ApiError && reading.error.code === 'LOT_NOT_FOUND';
  const item = (piece: PieceSummary) => <li key={piece.pieceId}><Link to={piecePath(orderId, piece.pieceId)}>{piece.pieceId}</Link> · {statusLabels[piece.status]} · verifiche: {piece.inspectionCount}</li>;
  const again = lot?.pieces.filter(piece => piece.status === 'AWAITING_REINSPECTION') ?? [];
  return <section className={styles.page}><h1>Lotto{lot && ` ${lot.workOrderCode}`}</h1><div className={styles.actions}><Link to={lotsPath}>Tutti i lotti</Link></div>
    <PageStatus reading={reading} service="Qualità" periodic busy={false} expected={notOpen} />{notOpen && <LotNotOpen />}
    <LastInspectionLine last={lastInspection(location.state)} />
    {lot && <><p className={styles.meta}>Aperto il {instant(lot.openedAt)} · pezzi da {lot.firstPieceId} a {lot.lastPieceId}</p><LotCountList counts={lot.counts} quantity={lot.quantity} />
      {allAccepted(lot) ? <p className={styles.success}>Tutti i pezzi del lotto sono accettati.</p> : <>
        <section className={styles.group} aria-labelledby="again-title"><h2 id="again-title">Da riverificare</h2>
          {again.length > 0 ? <Paged items={again} label="Pezzi da riverificare" render={item} /> : <p>Nessun pezzo da riverificare.</p>}
          {lot.counts.rejected > 0 && <p>{lot.counts.rejected === 1 ? 'Un pezzo respinto attende' : `${lot.counts.rejected} pezzi respinti attendono`} la rilavorazione. Quando Produzione la completa, il pezzo torna qui dopo qualche secondo.</p>}</section>
        <PieceChoice lot={lot} orderId={orderId} /></>}
      {lot.pieces.length > 0 && <section className={styles.group} aria-labelledby="done-title"><h2 id="done-title">Pezzi già verificati</h2><Paged items={lot.pieces} label="Pezzi già verificati" render={item} /></section>}</>}
  </section>;
}
export function QualityLot() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <InvalidLink to={lotsPath} label="Torna ai lotti" />;
  return <RequireSession><LotPage key={orderId} orderId={orderId} /></RequireSession>;
}
