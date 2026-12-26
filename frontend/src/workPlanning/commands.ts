import type { ApiClient } from '../api/client';
import { assignOperation, completeOperation, expectedAfterAssignment } from '../api/workPlanning';
import type { Command } from '../commands/CommandRun';
import { lastAssignment, samePair, withOperation, type AssignmentRecord, type Pair, type WorkOperation, type WorkPlan, type WorkResources } from './model';
export interface PlanState { plan: WorkPlan; resources: WorkResources }
const named = (pair: Pair) => `${pair.machineId} e ${pair.operatorId}`;
const listed = (items: AssignmentRecord[]) => items.map(item => `${named(item)} (versione ${item.operationVersion})`).join(', ');
const find = (state: PlanState, before: WorkOperation) => state.plan.operations.find(operation => operation.sequence === before.sequence);
const same = (state: PlanState, before: WorkOperation) => {
  const now = find(state, before); return now?.status === before.status && now.version === before.version;
};
const apply = (state: PlanState, result: WorkOperation): PlanState => ({ ...state, plan: withOperation(state.plan, result) });
/** Che cosa è cambiato, ricavato dallo storico, quando la versione supera quella attesa. */
export function assignmentIntervention(before: WorkOperation, pair: Pair, after: WorkOperation): string | undefined {
  const expected = expectedAfterAssignment(before, pair);
  if (after.version <= expected) return undefined;
  const added = after.assignments.filter(item => item.operationVersion > before.version);
  const mine = added.map(item => samePair(item, pair)).lastIndexOf(true);
  const others = added.filter((_, index) => index !== mine);
  return [others.length > 0 && `Altre assegnazioni registrate: ${listed(others)}.`,
    after.completion && `La lavorazione risulta già completata con ${named(after.completion)}.`,
    `Versione attesa ${expected}, ricevuta ${after.version}.`,
    after.completion ? 'Un completamento non si annulla.' : 'Controlla il piano: l’assegnazione si può ancora cambiare.'].filter(Boolean).join(' ');
}
export function completionIntervention(before: WorkOperation, after: WorkOperation): string | undefined {
  const shown = lastAssignment(before); const expected = before.version + 1; const other = !samePair(after.completion, shown);
  if (after.version <= expected && !other) return undefined;
  const added = after.assignments.filter(item => item.operationVersion > before.version);
  return [added.length > 0 && `Assegnazioni cambiate: ${listed(added)}.`,
    other && after.completion && shown && `È stata completata con ${named(after.completion)}, non con ${named(shown)}.`,
    `Versione attesa ${expected}, ricevuta ${after.version}.`, 'Controlla il piano: un completamento non si annulla.'].filter(Boolean).join(' ');
}
/** Differenze fra la lavorazione inviata e quella riletta; nessuna finché la lettura è ancora la precedente. */
export function operationChanges(before: WorkOperation, now: WorkOperation | undefined): string | undefined {
  if (!now || now.version === before.version) return undefined;
  const added = now.assignments.filter(item => item.operationVersion > before.version); const current = lastAssignment(now);
  return [added.length > 0 && `Assegnazioni registrate da allora: ${listed(added)}.`,
    now.completion ? `La lavorazione risulta completata con ${named(now.completion)}.` : current && `Ora è assegnata a ${named(current)}.`,
    `La versione inviata era ${before.version}, quella attuale è ${now.version}.`].filter(Boolean).join(' ');
}
export function assignmentCommand(api: ApiClient, orderId: string, before: WorkOperation, pair: Pair): Command<PlanState, WorkOperation> {
  return {
    name: `assegnazione di ${before.code} a ${named(pair)}`,
    send: async () => ({ result: await assignOperation(api, orderId, before, pair), replay: false }),
    registered: state => { const now = find(state, before); return now && samePair(lastAssignment(now), pair) ? now : undefined; },
    unchanged: state => same(state, before), readBeforeRepeat: true, apply,
    confirmation: after => after.version === before.version ? `${before.code} era già assegnata a ${named(pair)}: nulla è cambiato.` : `${before.code} è assegnata a ${named(pair)}.`,
    intervention: after => assignmentIntervention(before, pair, after),
    changes: state => operationChanges(before, find(state, before)),
  };
}
export function completionCommand(api: ApiClient, orderId: string, before: WorkOperation): Command<PlanState, WorkOperation> {
  return {
    name: `completamento di ${before.code}`,
    send: async () => ({ result: await completeOperation(api, orderId, before), replay: false }),
    registered: state => { const now = find(state, before); return now?.status === 'COMPLETED' ? now : undefined; },
    unchanged: state => same(state, before), readBeforeRepeat: true, apply,
    confirmation: after => `${before.code} è completata con ${named(after.completion!)}.`,
    intervention: after => completionIntervention(before, after),
    changes: state => operationChanges(before, find(state, before)), problem: { completion: true },
  };
}
