import type { ApiClient, ApiResponse } from './client';
import { checkedError, commandOptions, invalidResponse } from './problems';
import { isOrderId } from '../routing';
import { isWorkOperation, isWorkPlan, isWorkResources, lastAssignment, samePair, type Pair, type WorkOperation } from '../workPlanning/model';
async function read<T>(call: Promise<ApiResponse>, valid: (data: unknown) => data is T): Promise<T> {
  let response: ApiResponse;
  try { response = await call; } catch (error) { throw checkedError(error, 'planning', false); }
  if (response.status !== 200 || !valid(response.data)) throw invalidResponse(response.status, false);
  return response.data;
}
function planUrl(orderId: string) {
  if (!isOrderId(orderId)) throw new Error('ID non valido');
  return `/api/production/work-orders/${orderId}/work-plan`;
}
export const readPlan = (api: ApiClient, orderId: string, signal?: AbortSignal) =>
  read(api.get(planUrl(orderId), signal, { expectJson: true }), data => isWorkPlan(data, orderId));
export const readResources = (api: ApiClient, signal?: AbortSignal) =>
  read(api.get('/api/production/resources', signal, { expectJson: true }), isWorkResources);
async function command(call: Promise<ApiResponse>, valid: (operation: WorkOperation) => boolean): Promise<WorkOperation> {
  let response: ApiResponse;
  try { response = await call; } catch (error) { throw checkedError(error, 'planning', true); }
  if (response.status !== 200 || !isWorkOperation(response.data) || !valid(response.data)) throw invalidResponse(response.status, true);
  return response.data;
}
const operationUrl = (orderId: string, sequence: number) => `${planUrl(orderId)}/operations/${sequence}`;
/** `before` è la lavorazione mostrata: le versioni crescono sempre, quindi una risposta più vecchia è incoerente. */
const follows = (before: WorkOperation, after: WorkOperation, version: number) =>
  after.sequence === before.sequence && after.code === before.code && after.version >= version;
export const expectedAfterAssignment = (before: WorkOperation, pair: Pair) => samePair(lastAssignment(before), pair) ? before.version : before.version + 1;
export function assignOperation(api: ApiClient, orderId: string, before: WorkOperation, pair: Pair) {
  return command(api.put(`${operationUrl(orderId, before.sequence)}/assignment`, { machineId: pair.machineId, operatorId: pair.operatorId }, undefined, commandOptions),
    after => after.status === 'ASSIGNED' && samePair(lastAssignment(after), pair) && follows(before, after, expectedAfterAssignment(before, pair)));
}
export function completeOperation(api: ApiClient, orderId: string, before: WorkOperation) {
  return command(api.post(`${operationUrl(orderId, before.sequence)}/completion`, {}, undefined, commandOptions),
    after => after.status === 'COMPLETED' && follows(before, after, before.version + 1));
}
