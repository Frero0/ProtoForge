import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { readHistory } from '../api/maintenance';
import { useMaintenanceApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { ConfirmBox } from '../components/ConfirmBox';
import { Paged } from '../components/Paged';
import { PageStatus } from '../components/PageStatus';
import { emptyStoppageDraft, sameDraft, sameTarget, StoppageForm, type StoppageDraft } from '../components/StoppageForm';
import { instant } from '../components/instants';
import { restorationCommand, stoppageCommand } from '../maintenance/commands';
import { expectedNow, machineStateLabels, reasonLabels, type Expected, type Stoppage, type StoppageHistory } from '../maintenance/model';
import { useReader } from '../reading/useReader';
import { isMachineId, maintenancePath } from '../routing';
import { InvalidLink } from './InvalidLink';
import styles from './WorkOrders.module.css';
const never = () => false;
const described = ({ kind, number }: Expected) => kind === 'stoppage' ? `il fermo ${number}` : `il ripristino del fermo ${number}`;
function StoppageItem({ stoppage: { number, reason, description, stoppedAt, restoration } }: { stoppage: Stoppage }) {
  return <li><h3>Fermo {number} · {restoration ? 'Ripristinato' : 'Aperto'}</h3><p>{reasonLabels[reason]} · dal {instant(stoppedAt)}</p><p className={styles.verbatim}>{description}</p>
    {restoration && <><p>Ripristinato il {instant(restoration.restoredAt)}</p><p className={styles.verbatim}>{restoration.workPerformed}</p></>}</li>;
}
/** Testo compilato per una situazione superata: resta leggibile, ma non si invia. */
function SupersededDraft({ draft, now, announced, onUse, onDiscard }: { draft: StoppageDraft; now: Expected; announced: boolean; onUse: () => void; onDiscard: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  // La conferma può essere sparita sotto il focus: si recupera solo se è andato perso.
  useEffect(() => { if (document.activeElement === document.body) box.current?.focus(); }, []);
  return <div ref={box} tabIndex={-1} role={announced ? undefined : 'alert'} className={styles.warning}><h2>La situazione della macchina è cambiata</h2>
    <p>Il testo è scritto per {described(draft)}, che non si può più registrare. {sameTarget(draft, now) ? 'Usa Aggiorna per leggere lo storico.' : `Ora si può registrare ${described(now)}.`}</p>
    {draft.kind !== now.kind && <p>{draft.kind === 'stoppage' ? 'La descrizione di un fermo non diventa il lavoro svolto: scarta il testo per registrare il ripristino, oppure tienilo per il prossimo fermo.'
      : 'Il lavoro svolto non diventa la descrizione di un fermo: scarta il testo per registrare un fermo, oppure tienilo per il prossimo ripristino.'}</p>}
    <div className={styles.actions}>{draft.kind === now.kind && draft.number !== now.number && <button onClick={onUse}>Usa il testo per {described(now)}</button>}
      <button className={styles.quiet} onClick={onDiscard}>Scarta il testo</button></div></div>;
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
  return <section className={styles.page}><h1>Macchina {machineId}</h1>
    <div className={styles.actions}><Link to={maintenancePath}>Tutte le macchine</Link></div>
    <PageStatus reading={reading} service="Manutenzione" periodic busy={busy} />
    <CommandOutcome view={command} service="Manutenzione" />
    {machine && now && shown && <><p>{machine.machineName} · Stato: <strong>{machineStateLabels[machine.status]}</strong></p>
      {blocked && live && <SupersededDraft draft={live} now={now} announced={!!command.outcome && !confirmed} onUse={() => setDraft({ ...live, number: now.number })} onDiscard={() => setDraft(undefined)} />}
      <StoppageForm key={`${shown.kind}-${shown.number}`} draft={shown} busy={busy} blocked={blocked} onChange={next => { setConfirming(undefined); setDraft(next); }}
        onReview={element => { opener.current = element; setDraft(shown); setConfirming({ kind: shown.kind, number: shown.number }); }} />
      {toConfirm && reason && <ConfirmBox title={`Confermi ${described(toConfirm)} di ${machineId}?`} confirm={toConfirm.kind === 'stoppage' ? 'Conferma fermo' : 'Conferma ripristino'}
        onCancel={() => { setConfirming(undefined); opener.current?.focus(); }} onConfirm={() => send(toConfirm)}>
        <dl className={styles.details}><dt>Macchina</dt><dd>{machineId}</dd><dt>Numero del fermo</dt><dd>{toConfirm.number}</dd><dt>Motivo</dt><dd>{reasonLabels[reason]}</dd>
          <dt>{toConfirm.kind === 'stoppage' ? 'Descrizione' : 'Lavoro svolto'}</dt><dd className={styles.verbatim}>{toConfirm.text}</dd></dl>
        <p>Una scheda registrata non si può correggere né cancellare.</p></ConfirmBox>}
      <section className={styles.group} aria-labelledby="history-title"><h2 id="history-title">Storico dei fermi</h2>
        {machine.stoppages.length === 0 ? <p>Nessun fermo registrato.</p> : <Paged items={[...machine.stoppages].reverse()} label="Fermi" render={item => <StoppageItem key={item.number} stoppage={item} />} />}</section></>}
  </section>;
}
export function MachinePage() {
  const { machineId } = useParams();
  if (!isMachineId(machineId)) return <InvalidLink to={maintenancePath} label="Torna alle macchine" />;
  return <RequireSession><MachineStoppages key={machineId} machineId={machineId} /></RequireSession>;
}
