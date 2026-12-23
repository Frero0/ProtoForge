import { sameId } from '../validation';
import type { CurrentAssignment, Machine, Operator } from './model';
export type Group = 'available' | 'busy' | 'unsuitable';
export interface Choice { id: string; name: string; group: Group; reason: string }
export const groupLabels: Record<Group, string> = { available: 'Disponibili', busy: 'Occupati o fermi', unsuitable: 'Non compatibili' };
interface Work { orderId: string; sequence: number; code: string }
function occupation(current: CurrentAssignment | null, work: Work): { here: boolean; reason?: string } {
  if (!current) return { here: false };
  if (sameId(current.workOrderId, work.orderId) && current.sequence === work.sequence) return { here: true };
  return { here: false, reason: `in uso per ${current.workOrderCode}, lavorazione ${current.sequence}` };
}
function choice(item: { id: string; name: string }, unsuitable: string | undefined, blocked: (string | undefined)[], here: boolean): Choice {
  const reasons = [unsuitable, ...blocked].filter((reason): reason is string => !!reason);
  return { id: item.id, name: item.name, group: unsuitable ? 'unsuitable' : reasons.length ? 'busy' : 'available',
    reason: reasons.join('; ') || (here ? 'già assegnata a questa lavorazione' : 'disponibile') };
}
/** Le risorse restano tutte selezionabili: il gruppo informa, il rifiuto lo dà il servizio. */
export function machineChoice(machine: Machine, work: Work): Choice {
  const { here, reason } = occupation(machine.currentAssignment, work);
  return choice(machine, machine.operationCodes.includes(work.code) ? undefined : `non esegue ${work.code}`,
    [machine.availability === 'STOPPED' ? 'ferma' : undefined, reason], here);
}
export function operatorChoice(operator: Operator, work: Work): Choice {
  const { here, reason } = occupation(operator.currentAssignment, work);
  const result = choice(operator, operator.qualifiedCodes.includes(work.code) ? undefined : `non qualificato per ${work.code}`, [reason], here);
  return here && result.group === 'available' ? { ...result, reason: 'già assegnato a questa lavorazione' } : result;
}
