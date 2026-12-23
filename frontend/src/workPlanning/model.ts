import { isOrderId } from '../routing';
import { closed, distinct, increasing, int32, integer, matches, orderCode, record, sameId, text, utc } from '../validation';
export interface Pair { machineId: string; operatorId: string }
export interface AssignmentRecord extends Pair { assignedAt: string; operationVersion: number }
export interface Completion extends Pair { completionId: string; completedAt: string; operationVersion: number }
export interface WorkOperation { sequence: number; code: string; description: string; status: 'UNASSIGNED' | 'ASSIGNED' | 'COMPLETED';
  version: number; assignments: AssignmentRecord[]; completion?: Completion }
export interface WorkPlan { workOrderId: string; workOrderCode: string; quantity: number; materialsReserved: boolean;
  nextSequence: number | null; operations: WorkOperation[] }
export interface CurrentAssignment { workOrderId: string; workOrderCode: string; sequence: number }
export interface Machine { id: string; name: string; operationCodes: string[]; availability: 'AVAILABLE' | 'STOPPED'; currentAssignment: CurrentAssignment | null }
export interface Operator { id: string; name: string; qualifiedCodes: string[]; currentAssignment: CurrentAssignment | null }
export interface WorkResources { machines: Machine[]; operators: Operator[] }

const resourceId = (v: unknown): v is string => matches(v, /^[A-Z0-9][A-Z0-9-]{0,31}(?![\s\S])/);
const pair = (v: Record<string, unknown>) => resourceId(v.machineId) && resourceId(v.operatorId);
export const samePair = (a: Pair | undefined, b: Pair | undefined) => !!a && !!b && a.machineId === b.machineId && a.operatorId === b.operatorId;
export const lastAssignment = (operation: WorkOperation): AssignmentRecord | undefined => operation.assignments.at(-1);

export function isWorkOperation(value: unknown): value is WorkOperation {
  if (!record(value) || !closed(value, 'sequence code description status version assignments completion')
    || !integer(value.sequence, int32) || !text(value.code, 64) || !text(value.description, 1024)
    || !integer(value.version, undefined, 0) || !Array.isArray(value.assignments)) return false;
  const history: unknown[] = value.assignments;
  if (!history.every((item): item is AssignmentRecord => record(item) && closed(item, 'machineId operatorId assignedAt operationVersion')
    && pair(item) && utc(item.assignedAt) && integer(item.operationVersion)) || !increasing(history.map(item => item.operationVersion))) return false;
  const last = history.at(-1);
  if (value.status === 'UNASSIGNED') return value.version === 0 && !last && !('completion' in value);
  if (value.status === 'ASSIGNED') return last?.operationVersion === value.version && !('completion' in value);
  const done = value.completion;
  return value.status === 'COMPLETED' && !!last && record(done) && closed(done, 'completionId completedAt operationVersion machineId operatorId')
    && isOrderId(done.completionId) && utc(done.completedAt) && done.operationVersion === value.version && value.version === last.operationVersion + 1
    && done.machineId === last.machineId && done.operatorId === last.operatorId;
}
const firstOpen = (operations: WorkOperation[]) => operations.find(operation => operation.status !== 'COMPLETED')?.sequence ?? null;
export function isWorkPlan(value: unknown, orderId: string): value is WorkPlan {
  if (!record(value) || !closed(value, 'workOrderId workOrderCode quantity materialsReserved nextSequence operations')
    || !isOrderId(value.workOrderId) || !sameId(value.workOrderId, orderId) || !orderCode(value.workOrderCode) || !integer(value.quantity, int32)
    || typeof value.materialsReserved !== 'boolean' || !Array.isArray(value.operations) || value.operations.length === 0) return false;
  const operations: unknown[] = value.operations;
  return operations.every(isWorkOperation) && increasing(operations.map(operation => operation.sequence))
    && value.nextSequence === firstOpen(operations)
    && operations.every(operation => operation.sequence === value.nextSequence || operation.status !== 'ASSIGNED')
    && operations.every(operation => operation.status !== 'COMPLETED' || value.nextSequence === null || operation.sequence < Number(value.nextSequence));
}
/** Piano dopo una risposta valida, in attesa della rilettura. */
export function withOperation(plan: WorkPlan, operation: WorkOperation): WorkPlan {
  const operations = plan.operations.map(item => item.sequence === operation.sequence ? operation : item);
  return { ...plan, operations, nextSequence: firstOpen(operations) };
}
const codes = (value: unknown): value is string[] => Array.isArray(value) && value.length > 0 && value.every(code => text(code, 64)) && distinct(value);
const assignment = (value: unknown): value is CurrentAssignment | null => value === null || (record(value)
  && closed(value, 'workOrderId workOrderCode sequence') && isOrderId(value.workOrderId) && orderCode(value.workOrderCode) && integer(value.sequence, int32));
const busyWith = (items: { currentAssignment: CurrentAssignment | null }[]) => items.flatMap(({ currentAssignment: work }) =>
  work ? [`${work.workOrderId.toLowerCase()}/${work.sequence}/${work.workOrderCode}`] : []).sort();
export function isWorkResources(value: unknown): value is WorkResources {
  if (!record(value) || !closed(value, 'machines operators') || !Array.isArray(value.machines) || !Array.isArray(value.operators)) return false;
  const machines: unknown[] = value.machines; const operators: unknown[] = value.operators;
  if (!machines.every((item): item is Machine => record(item) && closed(item, 'id name operationCodes availability currentAssignment') && resourceId(item.id)
    && text(item.name, 128) && codes(item.operationCodes) && ['AVAILABLE', 'STOPPED'].includes(String(item.availability)) && assignment(item.currentAssignment))) return false;
  if (!operators.every((item): item is Operator => record(item) && closed(item, 'id name qualifiedCodes currentAssignment') && resourceId(item.id)
    && text(item.name, 128) && codes(item.qualifiedCodes) && assignment(item.currentAssignment))) return false;
  // Una lavorazione assegnata impegna una macchina e un operatore: le due liste devono corrispondere.
  const busyMachines = busyWith(machines); const busyOperators = busyWith(operators);
  return distinct(machines.map(item => item.id)) && distinct(operators.map(item => item.id)) && distinct(busyMachines)
    && busyMachines.length === busyOperators.length && busyMachines.every((work, index) => work === busyOperators[index]);
}
