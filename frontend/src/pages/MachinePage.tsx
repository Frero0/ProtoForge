import { useCallback, useEffect, useRef, useState, type Ref } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { readHistory } from '../api/maintenance';
import { useMaintenanceApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { ConfirmBox } from '../components/ConfirmBox';
import { Instant } from '../components/Instant';
import { MachineMark, machineTones } from '../components/MachineMark';
import { Paged } from '../components/Paged';
import { PageStatus } from '../components/PageStatus';
import { emptyStoppageDraft, sameDraft, sameTarget, StoppageForm, type StoppageDraft } from '../components/StoppageForm';
import { restorationCommand, stoppageCommand } from '../maintenance/commands';
import { expectedNow, machineStateLabels, reasonLabels, type Expected, type Stoppage, type StoppageHistory } from '../maintenance/model';
import { useReader } from '../reading/useReader';
import { isMachineId, maintenancePath } from '../routing';
import { InvalidLink } from './InvalidLink';
import shared from './Shared.module.css';
import styles from './MachinePage.module.css';
const never = () => false;
const described = ({ kind, number }: Expected) => kind === 'stoppage' ? `il fermo ${number}` : `il ripristino del fermo ${number}`;
function StoppageItem({ stoppage: { number, reason, description, stoppedAt, restoration } }: { stoppage: Stoppage }) {
  return <li><MachineMark state={restoration ? 'AVAILABLE' : 'STOPPED'} /><div><h3>Fermo {number} · {restoration ? 'Ripristinato' : 'Aperto'}</h3><p><strong>{reasonLabels[reason]}</strong> · dal <Instant value={stoppedAt} /></p><p className={shared.notes}>{description}</p>
    {restoration && <div className={styles.restored}><p>Ripristinato il <Instant value={restoration.restoredAt} /></p><p className={shared.notes}>{restoration.workPerformed}</p></div>}</div></li>;
}
/** Il fermo da ripristinare, prima del modulo: gli stessi dati della sua voce nello storico. */
function OpenStoppage({ stoppage: { number, reason, description, stoppedAt } }: { stoppage: Stoppage }) {
  return <section className={styles.open} aria-labelledby="open-title"><h2 id="open-title"><MachineMark state="STOPPED" />Fermo aperto</h2>
    <dl><div><dt>Numero</dt><dd>{number}</dd></div><div><dt>Motivo</dt><dd>{reasonLabels[reason]}</dd></div><div><dt>Inizio</dt><dd><Instant value={stoppedAt} /></dd></div>
      <div className={styles.description}><dt>Descrizione</dt><dd>{description}</dd></div></dl></section>;
}
/** Testo compilato per una situazione superata: resta leggibile, ma non si invia. */
function SupersededDraft({ draft, now, announced, box, onUse, onDiscard }: { draft: StoppageDraft; now: Expected; announced: boolean; box: Ref<HTMLDivElement>; onUse: () => void; onDiscard: () => void }) {
  return <div ref={box} tabIndex={-1} role={announced ? undefined : 'alert'} className={shared.changed}><h2>La situazione della macchina è cambiata</h2>
    <p>Il testo è scritto per {described(draft)}, che non si può più registrare. {sameTarget(draft, now) ? 'Usa Aggiorna per leggere lo storico.' : `Ora si può registrare ${described(now)}.`}</p>
    {draft.kind !== now.kind && <p>{draft.kind === 'stoppage' ? 'La descrizione di un fermo non diventa il lavoro svolto: scarta il testo per registrare il ripristino, oppure tienilo per il prossimo fermo.'
      : 'Il lavoro svolto non diventa la descrizione di un fermo: scarta il testo per registrare un fermo, oppure tienilo per il prossimo ripristino.'}</p>}
    <div className={shared.links}>{draft.kind === now.kind && draft.number !== now.number && <button className={`${shared.primary} ${shared.action}`} onClick={onUse}>Usa il testo per {described(now)}</button>}
      <button className={shared.secondary} onClick={onDiscard}>Scarta il testo</button></div></div>;
}
function MachineStoppages({ machineId }: { machineId: string }) {
  const api = useMaintenanceApi();
  const read = useCallback((signal: AbortSignal) => readHistory(api, machineId, signal), [api, machineId]);
  const reading = useReader({ read, periodic: true, finished: never }); const command = useCommand<StoppageHistory, Stoppage>(reading);
  const [draft, setDraft] = useState<StoppageDraft>(); const [confirming, setConfirming] = useState<Expected>();
  const sent = useRef<StoppageDraft | undefined>(undefined); const opener = useRef<HTMLButtonElement | null>(null);
  const { outcome } = command; const confirmed = outcome?.kind === 'confirmed'; const busy = !!command.stage;
  // Si scarta solo ciò che è stato registrato: un testo modificato dopo l'invio resta, come bozza superata.
  useEffect(() => { if (confirmed) setDraft(written => sameDraft(written, sent.current) ? undefined : written); }, [confirmed]);
  const machine = reading.data; const now = machine && expectedNow(machine);
  // Quel numero esiste già con un altro contenuto: inutile inviarlo di nuovo, anche se la rilettura non è riuscita.
  const conflict = outcome?.kind === 'refused' && outcome.error instanceof ApiError && ['STOPPAGE_CONFLICT', 'RESTORATION_CONFLICT'].includes(outcome.error.code ?? '');
  const live = confirmed && sameDraft(draft, sent.current) ? undefined : draft;
  const shown = live ?? (now && emptyStoppageDraft(now));
  const blocked = !busy && !!shown && (!sameTarget(shown, now) || (conflict && sameTarget(shown, sent.current)));
  const open = machine?.stoppages.at(-1);
  // La conferma vale per la situazione mostrata: se cambia, la richiesta sparisce.
  const toConfirm = sameTarget(confirming, live) && !busy && !blocked ? live : undefined; const reason = toConfirm?.kind === 'restoration' ? open?.reason : toConfirm?.reason;
  function send(written: StoppageDraft) {
    const { kind, number, reason: chosen, text } = written; setConfirming(undefined); sent.current = written;
    if (kind === 'restoration') void command.run(restorationCommand(api, machineId, number, text));
    else if (chosen) void command.run(stoppageCommand(api, machineId, number, { reason: chosen, description: text }));
  }
  // Il pulsante che aveva il focus può essere sparito con la conferma: si recupera solo se è andato perso. L'esito del comando, se compare insieme, ha la precedenza.
  const superseded = blocked && !!live; const changed = useRef<HTMLDivElement>(null);
  useEffect(() => { if (superseded && document.activeElement === document.body) changed.current?.focus(); }, [superseded]);
  // L'invio si annuncia sotto il pulsante: se lì non c'è posto, la pagina scorre quanto basta a mostrarlo.
  const place = useRef<HTMLDivElement>(null); useEffect(() => { if (busy) place.current?.scrollIntoView?.({ block: 'nearest' }); }, [busy]);
  // L'esito sta sotto il modulo che lo ha prodotto; quando quel modulo lascia il posto a un altro, passa sopra il nuovo.
  const past = !busy && !sameTarget(shown, sent.current);
  const tone = confirmed ? shared.registered : outcome?.kind === 'refused' ? shared.refused : outcome ? shared.unclear : '';
  const report = command.command && <div key="outcome" ref={place} className={`${shared.report} ${tone}`}><CommandOutcome view={command} service="Manutenzione" /></div>;
  return <div className={shared.page}>
    <div className={shared.heading}><div><h1><small>Macchina</small> <span>{machineId}</span></h1>{machine && <p className={styles.name}>{machine.machineName}</p>}</div>
      <div className={shared.links}><Link className={shared.secondary} to={maintenancePath}>Tutte le macchine</Link></div></div>
    <div className={`${shared.overview} ${styles.overview}`}><div className={`${shared.reading} ${shared.loading}`}><PageStatus reading={reading} service="Manutenzione" busy={busy} /></div>
      {machine && <p className={`${shared.about} ${shared.status} ${styles.state} ${machineTones[machine.status]}`}><MachineMark state={machine.status} /><span>Stato:</span> <strong>{machineStateLabels[machine.status]}</strong></p>}</div>
    {open && !open.restoration && <OpenStoppage stoppage={open} />}
    {machine && now && shown && <div className={shared.columns}><div className={shared.work}>
      {superseded && live && <SupersededDraft key="changed" box={changed} draft={live} now={now} announced={!!outcome && !confirmed} onUse={() => setDraft({ ...live, number: now.number })} onDiscard={() => setDraft(undefined)} />}
      {[past && report,
        <StoppageForm key={`${shown.kind}-${shown.number}`} draft={shown} busy={busy} blocked={blocked} onChange={next => { setConfirming(undefined); setDraft(next); }}
          onReview={element => { opener.current = element; setDraft(shown); setConfirming({ kind: shown.kind, number: shown.number }); }} />,
        toConfirm && reason && <div key="confirm" className={`${styles.confirm} ${machineTones[toConfirm.kind === 'stoppage' ? 'STOPPED' : 'AVAILABLE']}`}>
          <ConfirmBox title={`Confermi ${described(toConfirm)} di ${machineId}?`} confirm={toConfirm.kind === 'stoppage' ? 'Conferma fermo' : 'Conferma ripristino'}
            onCancel={() => { setConfirming(undefined); opener.current?.focus(); }} onConfirm={() => send(toConfirm)}>
            <dl className={shared.details}><dt>Macchina</dt><dd>{machineId}</dd><dt>Numero del fermo</dt><dd>{toConfirm.number}</dd><dt>Motivo</dt><dd>{reasonLabels[reason]}</dd>
              <dt>{toConfirm.kind === 'stoppage' ? 'Descrizione' : 'Lavoro svolto'}</dt><dd className={styles.verbatim}>{toConfirm.text}</dd></dl>
            <p>Una scheda registrata non si può correggere né cancellare.</p></ConfirmBox></div>,
        !past && report]}</div>
      <section className={`${shared.panel} ${shared.history} ${styles.history}`} aria-labelledby="history-title"><h2 id="history-title">Storico dei fermi</h2>
        {machine.stoppages.length === 0 ? <p className={shared.hint}>Nessun fermo registrato.</p> : <Paged items={[...machine.stoppages].reverse()} label="Fermi" render={item => <StoppageItem key={item.number} stoppage={item} />} />}</section></div>}
  </div>;
}
export function MachinePage() {
  const { machineId } = useParams();
  if (!isMachineId(machineId)) return <div className={`${shared.page} ${shared.invalid}`}><InvalidLink to={maintenancePath} label="Torna alle macchine" /></div>;
  return <RequireSession><MachineStoppages key={machineId} machineId={machineId} /></RequireSession>;
}
