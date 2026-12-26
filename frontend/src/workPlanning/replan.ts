import { closed, int32, integer, record, resourceId } from '../validation';
import type { PlanState } from './commands';
import type { MachineStoppage } from '../machineStoppages/model';
/** Alternativa scelta in Macchine ferme: accompagna la navigazione verso il piano, mai l'indirizzo. */
export interface Replan { sequence: number; machineId: string; operatorId: string; operationVersion: number }
export const replanState = ({ sequence, operatorId, operationVersion }: NonNullable<MachineStoppage['affectedOperation']>, machineId: string): { replan: Replan } =>
  ({ replan: { sequence, machineId, operatorId, operationVersion } });
/** Uno stato assente, vecchio o malformato si ignora. */
export function replanFrom(state: unknown): Replan | undefined {
  const replan = record(state) ? state.replan : undefined;
  return record(replan) && closed(replan, 'sequence machineId operatorId operationVersion') && integer(replan.sequence, int32) && integer(replan.operationVersion)
    && resourceId(replan.machineId) && resourceId(replan.operatorId) ? replan as unknown as Replan : undefined;
}
export type Preselection = { kind: 'selected'; replan: Replan } | { kind: 'changed' };
/** Vale solo se la lavorazione è ancora quella vista in Macchine ferme; risorse sconosciute si ignorano. */
export function preselect({ plan, resources }: PlanState, replan: Replan): Preselection | undefined {
  const operation = plan.operations.find(item => item.sequence === replan.sequence);
  if (!operation || !resources.machines.some(item => item.id === replan.machineId) || !resources.operators.some(item => item.id === replan.operatorId)) return undefined;
  return operation.status === 'ASSIGNED' && operation.version === replan.operationVersion ? { kind: 'selected', replan } : { kind: 'changed' };
}
