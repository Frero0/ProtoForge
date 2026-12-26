import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { RequireSession } from '../auth/RequireSession';
import { readPlan, readResources } from '../api/workPlanning';
import { useProductionApi } from '../api/useApi';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { ConfirmBox } from '../components/ConfirmBox';
import { PageStatus } from '../components/PageStatus';
import { instant } from '../components/instants';
import { useReader } from '../reading/useReader';
import { isOrderId, orderPath, outcomesPath, stoppedMachinesPath } from '../routing';
import { assignmentCommand, completionCommand, type PlanState } from '../workPlanning/commands';
import { lastAssignment, type Pair, type WorkOperation } from '../workPlanning/model';
import { preselect, replanFrom, type Preselection } from '../workPlanning/replan';
import { groupLabels, machineChoice, operatorChoice, type Choice, type Group } from '../workPlanning/resources';
import { InvalidLink } from './InvalidLink';
import styles from './WorkOrders.module.css';
const states = { UNASSIGNED: 'Da assegnare', ASSIGNED: 'Assegnata', COMPLETED: 'Completata' };
const never = () => false;

function OperationItem({ operation, next, stopped, busy, onComplete }: { operation: WorkOperation; next: boolean; stopped: boolean; busy: boolean; onComplete: (opener: HTMLButtonElement) => void }) {
  const current = lastAssignment(operation); const warning = useId();
  return <li value={operation.sequence}><h3>{operation.code} · {states[operation.status]}{next && ' · prossima'}{stopped && ' · da ripianificare'}</h3><p>{operation.description}</p>
    {current && <p>Macchina <strong>{current.machineId}</strong>, operatore <strong>{current.operatorId}</strong></p>}
    {operation.completion && <p>Completata il {instant(operation.completion.completedAt)}</p>}
    {operation.assignments.length > 0 && <details><summary>Storico delle assegnazioni di {operation.code} ({operation.assignments.length})</summary>
      <ol>{operation.assignments.map(item => <li key={item.operationVersion}>{item.machineId} e {item.operatorId} · {instant(item.assignedAt)} · versione {item.operationVersion}</li>)}</ol></details>}
    {/* Il piano non si aggiorna da solo: la macchina può essere già tornata, quindi Completa resta attivo. */}
    {stopped && current && <p id={warning}>All’ultima lettura {current.machineId} è ferma: finché lo è, il servizio rifiuta il completamento. Riassegna la lavorazione oppure attendi il ripristino. <Link to={stoppedMachinesPath}>Vedi le macchine ferme</Link></p>}
    {operation.status === 'ASSIGNED' && <button disabled={busy} aria-describedby={stopped ? warning : undefined} onClick={event => onComplete(event.currentTarget)}>Completa {operation.code}</button>}</li>;
}
function ResourceField({ legend, name, choices, value, error, field, onChange }: { legend: string; name: string; choices: Choice[]; value: string;
  error?: string; field: RefObject<HTMLFieldSetElement | null>; onChange: (id: string) => void }) {
  return <fieldset ref={field} className={styles.choices} aria-describedby={error ? `${name}-error` : undefined}><legend>{legend}</legend>
    {error && <p id={`${name}-error`} className={styles.fieldError}>{error}</p>}
    {(Object.keys(groupLabels) as Group[]).map(group => ({ group, items: choices.filter(choice => choice.group === group) })).filter(({ items }) => items.length > 0)
      .map(({ group, items }) => <div key={group} role="group" aria-label={`${legend}: ${groupLabels[group]}`}><h4>{groupLabels[group]}</h4>
        {items.map(choice => <label key={choice.id} className={styles.choice}>
          <input type="radio" name={name} value={choice.id} checked={value === choice.id} onChange={() => onChange(choice.id)} />
          <span><strong>{choice.id}</strong> {choice.name} <span className={styles.meta}>{choice.reason}</span></span></label>)}</div>)}</fieldset>;
}
function AssignmentForm({ state, orderId, busy, initial, onAssign }: { state: PlanState; orderId: string; busy: boolean; initial?: Pair & { sequence: number }; onAssign: (operation: WorkOperation, pair: Pair) => void }) {
  const [sequence, setSequence] = useState(initial?.sequence); const [pair, setPair] = useState<Pair>({ machineId: initial?.machineId ?? '', operatorId: initial?.operatorId ?? '' });
  const [checked, setChecked] = useState(false);
  const machine = useRef<HTMLFieldSetElement>(null); const operator = useRef<HTMLFieldSetElement>(null);
  const open = state.plan.operations.filter(operation => operation.status !== 'COMPLETED');
  const operation = open.find(item => item.sequence === sequence) ?? open[0];
  if (!operation) return null;
  const work = { orderId, sequence: operation.sequence, code: operation.code };
  function submit(event: FormEvent) {
    event.preventDefault(); setChecked(true);
    if (!pair.machineId) return machine.current?.querySelector('input')?.focus();
    if (!pair.operatorId) return operator.current?.querySelector('input')?.focus();
    onAssign(operation, pair);
  }
  return <form className={styles.group} onSubmit={submit} noValidate aria-labelledby="assign-title"><h2 id="assign-title">Assegna macchina e operatore</h2>
    <p className={styles.hint}>Tutte le risorse sono selezionabili: la compatibilità e la disponibilità le controlla il servizio al momento dell’invio.</p>
    <div className={styles.field}><label htmlFor="operation">Lavorazione</label>
      <select id="operation" value={operation.sequence} onChange={event => setSequence(Number(event.target.value))}>
        {open.map(item => <option key={item.sequence} value={item.sequence}>{item.sequence}. {item.code}{item.sequence === state.plan.nextSequence ? ' (prossima)' : ''}</option>)}</select></div>
    <ResourceField legend="Macchina" name="machine" choices={state.resources.machines.map(item => machineChoice(item, work))} value={pair.machineId}
      field={machine} error={checked && !pair.machineId ? 'Scegli una macchina.' : undefined} onChange={machineId => setPair({ ...pair, machineId })} />
    <ResourceField legend="Operatore" name="operator" choices={state.resources.operators.map(item => operatorChoice(item, work))} value={pair.operatorId}
      field={operator} error={checked && !pair.operatorId ? 'Scegli un operatore.' : undefined} onChange={operatorId => setPair({ ...pair, operatorId })} />
    <div className={styles.actions}><button type="submit" disabled={busy}>{operation.status === 'ASSIGNED' ? 'Riassegna' : 'Assegna'} {operation.code}</button></div></form>;
}
function Preselected({ preselection }: { preselection: Preselection }) {
  if (preselection.kind === 'changed') return <div role="alert" className={styles.warning}><h2>Nessuna scelta preselezionata</h2>
    <p>La lavorazione è cambiata da quando l’hai vista in Macchine ferme. Controlla il piano e scegli di nuovo.</p></div>;
  const { machineId, operatorId } = preselection.replan;
  return <div role="status" className={styles.group}><p>Dalla scelta in Macchine ferme sono stati preselezionati {machineId} e l’operatore attuale {operatorId}. Nulla è stato inviato: controlla il modulo e decidi.</p></div>;
}
function Plan({ orderId }: { orderId: string }) {
  const api = useProductionApi(); const location = useLocation(); const navigate = useNavigate();
  const read = useCallback(async (signal: AbortSignal): Promise<PlanState> => ({ plan: await readPlan(api, orderId, signal), resources: await readResources(api, signal) }), [api, orderId]);
  // Per riconoscere l'esito basta il piano: le risorse si rileggono subito dopo.
  const planOnly = useCallback(async (signal: AbortSignal, current: PlanState | undefined): Promise<PlanState> =>
    ({ plan: await readPlan(api, orderId, signal), resources: current?.resources ?? await readResources(api, signal) }), [api, orderId]);
  const reading = useReader({ read, periodic: false, finished: never });
  const command = useCommand<PlanState, WorkOperation>(reading, planOnly);
  const [confirming, setConfirming] = useState<{ sequence: number; version: number }>(); const opener = useRef<HTMLButtonElement | null>(null);
  const busy = !!command.stage; const plan = reading.data?.plan;
  // La scelta fatta in Macchine ferme si valuta una volta sola, sulla prima lettura riuscita.
  const [proposal, setProposal] = useState(() => replanFrom(location.state)); const [preselection, setPreselection] = useState<Preselection>();
  if (proposal && reading.data) { setProposal(undefined); setPreselection(preselect(reading.data, proposal)); }
  // Poi si toglie dalla cronologia: F5 e Indietro non la ripropongono.
  const used = !proposal && replanFrom(location.state) !== undefined;
  useEffect(() => { if (used) void navigate(location.pathname, { replace: true, state: null }); }, [used, navigate, location.pathname]);
  const chosen = preselection?.kind === 'selected' && preselection.replan.sequence === plan?.nextSequence ? preselection.replan : undefined;
  const stopped = (operation: WorkOperation) => operation.status === 'ASSIGNED'
    && reading.data?.resources.machines.find(machine => machine.id === lastAssignment(operation)?.machineId)?.availability === 'STOPPED';
  // La conferma vale per la situazione mostrata: se il piano cambia, la richiesta sparisce.
  const toConfirm = plan?.operations.find(item => item.sequence === confirming?.sequence && item.version === confirming.version && item.status === 'ASSIGNED');
  const pair = toConfirm && lastAssignment(toConfirm);
  return <section className={styles.page}><h1>Lavorazioni</h1>
    <div className={styles.actions}><Link to={orderPath(orderId)}>Torna alla commessa</Link><Link to={outcomesPath(orderId)}>Esiti e rilavorazioni</Link></div>
    <PageStatus reading={reading} service="Produzione" periodic={false} busy={busy} />
    <CommandOutcome view={command} service="Produzione" state={reading.data} />
    {preselection && !command.command && <Preselected preselection={preselection} />}
    {plan && reading.data && <>
      <dl className={styles.details}><dt>Commessa</dt><dd>{plan.workOrderCode}</dd><dt>Quantità</dt><dd>{plan.quantity} pezzi</dd>
        <dt>Riserva materiali</dt><dd>{plan.materialsReserved ? 'Confermata' : 'Non confermata'}</dd></dl>
      {!plan.materialsReserved && <div className={styles.warning}><p>Prima di assegnare serve una riserva materiali confermata. <Link to={orderPath(orderId)}>Apri la commessa e richiedi la riserva</Link>.</p></div>}
      {plan.nextSequence === null && <div className={styles.success}><p>Tutte le lavorazioni sono completate. Il lotto si apre in Qualità appena arriva l’informazione. <Link to={outcomesPath(orderId)}>Segui gli esiti</Link>.</p></div>}
      <section className={styles.group} aria-labelledby="plan-title"><h2 id="plan-title">Piano</h2><ol className={styles.operations}>{plan.operations.map(operation =>
        <OperationItem key={operation.sequence} operation={operation} next={operation.sequence === plan.nextSequence} stopped={stopped(operation)} busy={busy}
          onComplete={element => { opener.current = element; setConfirming({ sequence: operation.sequence, version: operation.version }); }} />)}</ol></section>
      {toConfirm && pair && <ConfirmBox title={`Confermi il completamento di ${toConfirm.code}?`} confirm="Conferma completamento"
        onCancel={() => { setConfirming(undefined); opener.current?.focus(); }}
        onConfirm={() => { setConfirming(undefined); void command.run(completionCommand(api, orderId, toConfirm)); }}>
        <dl className={styles.details}><dt>Lavorazione</dt><dd>{toConfirm.sequence}. {toConfirm.code}</dd><dt>Macchina</dt><dd>{pair.machineId}</dd><dt>Operatore</dt><dd>{pair.operatorId}</dd></dl>
        <p>Il completamento riguarda tutti i {plan.quantity} pezzi e non si può annullare.</p></ConfirmBox>}
      <AssignmentForm key={plan.nextSequence} state={reading.data} orderId={orderId} busy={busy} initial={chosen} onAssign={(operation, selected) => void command.run(assignmentCommand(api, orderId, operation, selected))} />
    </>}
  </section>;
}
export function WorkPlanning() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <InvalidLink to="/commesse" label="Torna alla ricerca" />;
  return <RequireSession><Plan key={orderId} orderId={orderId} /></RequireSession>;
}
