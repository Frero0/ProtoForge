import { reasonLabels } from '../maintenance/model';
import { isMachineId, isOrderId } from '../routing';
import { closed, comparable, distinct, int32, integer, matches, orderCode, record, resourceId, text, utc } from '../validation';
export interface AlternativeMachine { machineId: string; machineName: string }
export interface AffectedOperation { workOrderId: string; workOrderCode: string; sequence: number; operationCode: string; operationVersion: number; operatorId: string;
  alternativeMachines: AlternativeMachine[] }
export interface MachineStoppage extends AlternativeMachine { reason: string; stoppedAt: string; affectedOperation: AffectedOperation | null }
/** Il motivo è di Manutenzione: uno non ancora conosciuto qui si mostra com'è. */
export const reasonText = (reason: string) => Object.hasOwn(reasonLabels, reason) ? reasonLabels[reason as keyof typeof reasonLabels] : reason;

const isAlternative = (value: unknown): value is AlternativeMachine => record(value) && closed(value, 'machineId machineName') && isMachineId(value.machineId) && text(value.machineName, 128);
export function isAffectedOperation(value: unknown): value is AffectedOperation {
  if (!record(value) || !closed(value, 'workOrderId workOrderCode sequence operationCode operationVersion operatorId alternativeMachines') || !isOrderId(value.workOrderId)
    || !orderCode(value.workOrderCode) || !integer(value.sequence, int32) || !text(value.operationCode, 64) || !integer(value.operationVersion)
    || !resourceId(value.operatorId) || !Array.isArray(value.alternativeMachines)) return false;
  const alternatives: unknown[] = value.alternativeMachines;
  return alternatives.every(isAlternative) && distinct(alternatives.map(machine => machine.machineId));
}
export function isMachineStoppage(value: unknown): value is MachineStoppage {
  return record(value) && closed(value, 'machineId machineName reason stoppedAt affectedOperation') && isMachineId(value.machineId) && text(value.machineName, 128)
    && matches(value.reason, /^[A-Z][A-Z0-9_]{0,31}(?![\s\S])/) && utc(value.stoppedAt) && (value.affectedOperation === null || isAffectedOperation(value.affectedOperation));
}
/** Compatibilità delle alternative e nomi non si controllano: la pagina non legge l'anagrafica. */
export function isMachineStoppages(value: unknown): value is { machineStoppages: MachineStoppage[] } {
  if (!record(value) || !closed(value, 'machineStoppages') || !Array.isArray(value.machineStoppages)) return false;
  const items: unknown[] = value.machineStoppages; if (!items.every(isMachineStoppage)) return false;
  const stopped = items.map(item => item.machineId);
  // Una voce per macchina, dalla più vecchia; una macchina ferma non è mai un'alternativa.
  return distinct(stopped) && items.every((item, index) => {
    if (item.affectedOperation?.alternativeMachines.some(machine => stopped.includes(machine.machineId))) return false;
    if (index === 0) return true;
    const before = items[index - 1]; const [a, b] = [comparable(before.stoppedAt), comparable(item.stoppedAt)];
    return a < b || (a === b && before.machineId < item.machineId);
  });
}
