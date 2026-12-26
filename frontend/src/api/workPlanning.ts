import type { ApiClient, ApiResponse } from './client';
import { commandOptions } from './problems';
import { readValid, sendValid } from './reading';
import { isOrderId } from '../routing';
import { isWorkOperation, isWorkPlan, isWorkResources, lastAssignment, samePair, type Pair, type WorkOperation } from '../workPlanning/model';
function planUrl(orderId: string) {
  if (!isOrderId(orderId)) throw new Error('ID non valido');
  return `/api/production/work-orders/${orderId}/work-plan`;
}
export const readPlan = (api: ApiClient, orderId: string, signal?: AbortSignal) =>
  readValid('planning', api.get(planUrl(orderId), signal, { expectJson: true }), data => isWorkPlan(data, orderId));
export const readResources = (api: ApiClient, signal?: AbortSignal) =>
  readValid('planning', api.get('/api/production/resources', signal, { expectJson: true }), isWorkResources);
const command = async (call: Promise<ApiResponse>, valid: (operation: WorkOperation) => boolean) =>
  (await sendValid('planning', call, [200], (data): data is WorkOperation => isWorkOperation(data) && valid(data))).result;
/** Il comando vale solo per la versione mostrata alla persona, anche quando si ripete. */
const shown = (before: WorkOperation) => ({ ...commandOptions, ifMatch: before.version });
const operationUrl = (orderId: string, sequence: number) => `${planUrl(orderId)}/operations/${sequence}`;
/** `before` è la lavorazione mostrata: le versioni crescono sempre, quindi una risposta più vecchia è incoerente. */
const follows = (before: WorkOperation, after: WorkOperation, version: number) =>
  after.sequence === before.sequence && after.code === before.code && after.version >= version;
export const expectedAfterAssignment = (before: WorkOperation, pair: Pair) => samePair(lastAssignment(before), pair) ? before.version : before.version + 1;
export function assignOperation(api: ApiClient, orderId: string, before: WorkOperation, pair: Pair) {
  return command(api.put(`${operationUrl(orderId, before.sequence)}/assignment`, { machineId: pair.machineId, operatorId: pair.operatorId }, undefined, shown(before)),
    after => after.status === 'ASSIGNED' && samePair(lastAssignment(after), pair) && follows(before, after, expectedAfterAssignment(before, pair)));
}
export function completeOperation(api: ApiClient, orderId: string, before: WorkOperation) {
  return command(api.post(`${operationUrl(orderId, before.sequence)}/completion`, {}, undefined, shown(before)),
    after => after.status === 'COMPLETED' && follows(before, after, before.version + 1));
}
