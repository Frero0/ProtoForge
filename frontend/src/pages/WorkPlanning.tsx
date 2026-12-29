import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { RequireSession } from '../auth/RequireSession';
import { readPlan, readResources } from '../api/workPlanning';
import { useProductionApi } from '../api/useApi';
import type { Command } from '../commands/CommandRun';
import { useCommand } from '../commands/useCommand';
import { CommandOutcome } from '../components/CommandOutcome';
import { ConfirmBox } from '../components/ConfirmBox';
import { PageStatus } from '../components/PageStatus';
import { useReader } from '../reading/useReader';
import { isOrderId, orderPath, outcomesPath, stoppedMachinesPath } from '../routing';
import { assignmentCommand, completionCommand, type PlanState } from '../workPlanning/commands';
import { italian, readableInstant } from '../workOrders/presentation';
import { lastAssignment, type Pair, type WorkOperation, type WorkResources } from '../workPlanning/model';
import { preselect, replanFrom, type Preselection } from '../workPlanning/replan';
import { groupLabels, machineChoice, operatorChoice, type Choice, type Group } from '../workPlanning/resources';
import { InvalidLink } from './InvalidLink';
import home from './Home.module.css';
import detail from './WorkOrderDetail.module.css';
import styles from './WorkPlanning.module.css';
const states = { UNASSIGNED: 'Da assegnare', ASSIGNED: 'Assegnata', COMPLETED: 'Completata' };
const tones = { UNASSIGNED: styles.open, ASSIGNED: styles.assigned, COMPLETED: styles.completed };
const never = () => false;
/** Dove compare l'esito: nel modulo oppure nella lavorazione completata, indicata dalla sequenza. */
type Place = 'form' | number;

// Segni disegnati nella pagina: la configurazione pubblicata non ammette immagini incorporate nei CSS.
const marks: Record<Group, string> = { available: 'M4.5 8.3 7 10.8l4.5-5.3', busy: 'M8 4.2v4.6M8 11.6v.1', unsuitable: 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2' };
function Mark({ group }: { group: Group }) {
  return <svg className={styles.mark} viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" /><path d={marks[group]} /></svg>;
}
function Instant({ value }: { value: string }) {
  return <time dateTime={value} title={value}>{readableInstant(value, true)}</time>;
}
// Il nome accompagna l'ID solo se l'elenco già letto contiene proprio quell'ID.
const nameOf = (items: { id: string; name: string }[], id: string) => items.find(item => item.id === id)?.name;
const full = (items: { id: string; name: string }[], id: string) => { const name = nameOf(items, id); return name ? `${id} (${name})` : id; };
function Assigned({ pair, resources }: { pair: Pair; resources: WorkResources }) {
  return <><dt>Macchina</dt><dd><strong>{pair.machineId}</strong> {nameOf(resources.machines, pair.machineId)}</dd>
    <dt>Operatore</dt><dd><strong>{pair.operatorId}</strong> {nameOf(resources.operators, pair.operatorId)}</dd></>;
}

function OperationItem({ operation, resources, next, stopped, busy, onComplete, children }: { operation: WorkOperation; resources: WorkResources; next: boolean; stopped: boolean; busy: boolean;
  onComplete: (opener: HTMLButtonElement) => void; children?: ReactNode }) {
  const current = lastAssignment(operation); const warning = useId();
  return <li value={operation.sequence} className={`${tones[operation.status]} ${next ? styles.next : ''} ${stopped ? styles.stopped : ''}`}>
    <span className={styles.number}>{operation.sequence}</span>
    <div className={styles.operation}><h3>{operation.description} <code>{operation.code}</code></h3>
      <p className={styles.states}><span className={styles.state}>{states[operation.status]}</span>{next && <> <span className={styles.nextTag}>prossima</span></>}{stopped && <> <span className={styles.replan}>da ripianificare</span></>}</p>
      {(current || operation.completion) && <dl className={styles.facts}>{current && <Assigned pair={current} resources={resources} />}
        {operation.completion && <><dt>Completata il</dt><dd><Instant value={operation.completion.completedAt} /></dd></>}</dl>}
      {/* Il piano non si aggiorna da solo: la macchina può essere già tornata, quindi Completa resta attivo. */}
      {stopped && current && <p id={warning} className={styles.halt}>All’ultima lettura {current.machineId} è ferma: finché lo è, il servizio rifiuta il completamento. Riassegna la lavorazione oppure attendi il ripristino. <Link to={stoppedMachinesPath}>Vedi le macchine ferme</Link></p>}
      {operation.assignments.length > 0 && <details className={styles.history}><summary>Storico delle assegnazioni di {operation.code} ({operation.assignments.length})</summary>
        <ol>{operation.assignments.map(item => <li key={item.operationVersion}><p>{full(resources.machines, item.machineId)} e {full(resources.operators, item.operatorId)}</p>
          <p className={styles.when}><Instant value={item.assignedAt} />, versione {item.operationVersion}</p></li>)}</ol></details>}
      {operation.status === 'ASSIGNED' && <button className={styles.complete} disabled={busy} aria-describedby={stopped ? warning : undefined} onClick={event => onComplete(event.currentTarget)}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.6 6.4 12 13 4.6" /></svg>Completa {operation.code}</button>}
      {children}</div></li>;
}
type Resource = Choice & { skills: string };
function ResourceField({ legend, name, choices, value, error, field, onChange }: { legend: string; name: string; choices: Resource[]; value: string;
  error?: string; field: RefObject<HTMLFieldSetElement | null>; onChange: (id: string) => void }) {
  return <fieldset ref={field} className={styles.choices} aria-describedby={error ? `${name}-error` : undefined}><legend>{legend}</legend>
    {error && <p id={`${name}-error`} className={styles.fieldError}>{error}</p>}
    {(Object.keys(groupLabels) as Group[]).map(group => ({ group, items: choices.filter(choice => choice.group === group) })).filter(({ items }) => items.length > 0)
      .map(({ group, items }) => <div key={group} role="group" aria-label={`${legend}: ${groupLabels[group]}`} className={styles[group]}><h4>{groupLabels[group]}</h4>
        {items.map(choice => <label key={choice.id} className={styles.choice}>
          <input type="radio" name={name} value={choice.id} checked={value === choice.id} onChange={() => onChange(choice.id)} />
          <span><strong>{choice.id}</strong> {choice.name} <span className={styles.reason}><Mark group={group} /><span>{choice.reason}</span></span> <span className={styles.skills}>{choice.skills}</span></span></label>)}</div>)}</fieldset>;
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
  return <form className={styles.form} onSubmit={submit} noValidate aria-labelledby="assign-title"><h2 id="assign-title">Assegna macchina e operatore</h2>
    <p className={detail.hint}>Tutte le risorse sono selezionabili: la compatibilità e la disponibilità le controlla il servizio al momento dell’invio.</p>
    <div className={styles.field}><label htmlFor="operation">Lavorazione</label>
      <select id="operation" value={operation.sequence} onChange={event => setSequence(Number(event.target.value))}>
        {open.map(item => <option key={item.sequence} value={item.sequence}>{item.sequence}. {item.description} ({item.code}){item.sequence === state.plan.nextSequence ? ', prossima' : ''}</option>)}</select></div>
    <div className={styles.resources}><ResourceField legend="Macchina" name="machine" choices={state.resources.machines.map(item => ({ ...machineChoice(item, work), skills: `Esegue ${item.operationCodes.join(', ')}` }))} value={pair.machineId}
      field={machine} error={checked && !pair.machineId ? 'Scegli una macchina.' : undefined} onChange={machineId => setPair({ ...pair, machineId })} />
    <ResourceField legend="Operatore" name="operator" choices={state.resources.operators.map(item => ({ ...operatorChoice(item, work), skills: `Qualifiche: ${item.qualifiedCodes.join(', ')}` }))} value={pair.operatorId}
      field={operator} error={checked && !pair.operatorId ? 'Scegli un operatore.' : undefined} onChange={operatorId => setPair({ ...pair, operatorId })} /></div>
    <button type="submit" className={`${home.primary} ${styles.submit}`} disabled={busy}>{operation.status === 'ASSIGNED' ? 'Riassegna' : 'Assegna'} {operation.code}</button></form>;
}
function Preselected({ preselection }: { preselection: Preselection }) {
  if (preselection.kind === 'changed') return <div role="alert" className={styles.notice}><h2>Nessuna scelta preselezionata</h2>
    <p>La lavorazione è cambiata da quando l’hai vista in Macchine ferme. Controlla il piano e scegli di nuovo.</p></div>;
  const { machineId, operatorId } = preselection.replan;
  return <div role="status" className={styles.notice}><p>Dalla scelta in Macchine ferme sono stati preselezionati {machineId} e l’operatore attuale {operatorId}. Nulla è stato inviato: controlla il modulo e decidi.</p></div>;
}
function Plan({ orderId }: { orderId: string }) {
  const api = useProductionApi(); const location = useLocation(); const navigate = useNavigate();
  const read = useCallback(async (signal: AbortSignal): Promise<PlanState> => ({ plan: await readPlan(api, orderId, signal), resources: await readResources(api, signal) }), [api, orderId]);
  // Per riconoscere l'esito basta il piano: le risorse si rileggono subito dopo.
  const planOnly = useCallback(async (signal: AbortSignal, current: PlanState | undefined): Promise<PlanState> =>
    ({ plan: await readPlan(api, orderId, signal), resources: current?.resources ?? await readResources(api, signal) }), [api, orderId]);
  const reading = useReader({ read, periodic: false, finished: never });
  const command = useCommand<PlanState, WorkOperation>(reading, planOnly); const [place, setPlace] = useState<Place>();
  const [confirming, setConfirming] = useState<{ sequence: number; version: number }>(); const opener = useRef<HTMLButtonElement | null>(null);
  const busy = !!command.stage; const plan = reading.data?.plan; const resources = reading.data?.resources;
  function run(where: Place, next: Command<PlanState, WorkOperation>) { if (busy) return; setPlace(where); void command.run(next); }
  const outcome = command.command && <div className={`${styles.outcome} ${command.outcome?.kind === 'refused' ? styles.refused : ''}`}>
    <CommandOutcome view={command} service="Produzione" state={reading.data} /></div>;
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
  return <div className={detail.page}>
    <div className={detail.heading}><h1>Lavorazioni</h1>
      <div className={detail.links}><Link className={detail.secondary} to={orderPath(orderId)}>Torna alla commessa</Link><Link className={detail.secondary} to={outcomesPath(orderId)}>Esiti e rilavorazioni</Link></div></div>
    <div className={styles.overview}>
      <div className={styles.reading}><PageStatus reading={reading} service="Produzione" busy={busy} /></div>
      {plan && <dl className={`${detail.summary} ${styles.summary}`}><div><dt>Commessa</dt><dd>{plan.workOrderCode}</dd></div><div><dt>Quantità</dt><dd>{italian(String(plan.quantity))} pezzi</dd></div>
        <div><dt>Riserva materiali</dt><dd className={plan.materialsReserved ? undefined : styles.missing}>{plan.materialsReserved ? 'Confermata' : 'Non confermata'}</dd></div></dl>}
    </div>
    {preselection && !command.command && <Preselected preselection={preselection} />}
    {plan && resources && <div className={styles.columns}>
      <section className={`${detail.card} ${styles.plan}`} aria-labelledby="plan-title"><h2 id="plan-title">Piano</h2><ol className={styles.operations}>{plan.operations.map(operation =>
        <OperationItem key={operation.sequence} operation={operation} resources={resources} next={operation.sequence === plan.nextSequence} stopped={stopped(operation)} busy={busy}
          onComplete={element => { opener.current = element; setConfirming({ sequence: operation.sequence, version: operation.version }); }}>
          {toConfirm === operation && pair && <div className={styles.confirm}><ConfirmBox title={`Confermi il completamento di ${operation.code}?`} confirm="Conferma completamento"
            onCancel={() => { setConfirming(undefined); opener.current?.focus(); }}
            onConfirm={() => { setConfirming(undefined); run(operation.sequence, completionCommand(api, orderId, operation)); }}>
            <dl className={styles.facts}><dt>Lavorazione</dt><dd>{operation.sequence}. {operation.description} <code>{operation.code}</code></dd><Assigned pair={pair} resources={resources} /></dl>
            <p>Il completamento riguarda tutti i {italian(String(plan.quantity))} pezzi e non si può annullare.</p></ConfirmBox></div>}
          {place === operation.sequence && outcome}
        </OperationItem>)}</ol></section>
      <div className={`${detail.card} ${styles.assign} ${plan.nextSequence === null ? styles.finished : ''}`}>
        {plan.nextSequence === null ? <p className={styles.done}>Tutte le lavorazioni sono completate. Il lotto si apre in Qualità appena arriva l’informazione. <Link to={outcomesPath(orderId)}>Segui gli esiti</Link>.</p>
          : !plan.materialsReserved && <p className={styles.unreserved}>Prima di assegnare serve una riserva materiali confermata. <Link to={orderPath(orderId)}>Apri la commessa e richiedi la riserva</Link>.</p>}
        <AssignmentForm key={plan.nextSequence} state={reading.data!} orderId={orderId} busy={busy} initial={chosen} onAssign={(operation, selected) => run('form', assignmentCommand(api, orderId, operation, selected))} />
        {place === 'form' && outcome}
      </div></div>}
  </div>;
}
export function WorkPlanning() {
  const { orderId } = useParams();
  if (!isOrderId(orderId)) return <div className={`${detail.page} ${styles.invalid}`}><InvalidLink to="/commesse" label="Torna alla ricerca" /></div>;
  return <RequireSession><Plan key={orderId} orderId={orderId} /></RequireSession>;
}
