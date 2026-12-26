import { isMachineId, isOrderId } from '../routing';
import { closed, comparable, distinct, int32, integer, record, text, utc } from '../validation';
export const reasonLabels = { BREAKDOWN: 'Guasto', PLANNED_MAINTENANCE: 'Manutenzione programmata', OTHER: 'Altro' } as const;
export type StoppageReason = keyof typeof reasonLabels;
export interface StoppageReport { reason: StoppageReason; description: string }
export interface Restoration { workPerformed: string; restoredAt: string }
export interface Stoppage extends StoppageReport { machineId: string; number: number; stoppageId: string; stoppedAt: string; restoration: Restoration | null }
export type MachineState = 'AVAILABLE' | 'STOPPED';
export interface MachineStatus { machineId: string; machineName: string; status: MachineState; openStoppage: Stoppage | null; nextStoppageNumber: number | null }
export interface StoppageHistory { machineId: string; machineName: string; status: MachineState; nextStoppageNumber: number | null; stoppages: Stoppage[] }
export const machineStateLabels: Record<MachineState, string> = { AVAILABLE: 'Disponibile', STOPPED: 'Ferma' };

export const textLimit = 500;
/** Perché un testo di fermo o ripristino non si può inviare. Non si rifila nulla: conta, si invia e si confronta com'è scritto. */
export function textProblem(value: string): 'missing' | 'blank' | 'long' | 'unstorable' | undefined {
  if (!value) return 'missing';
  // Regola del contratto: trim() toglierebbe anche altri caratteri, come lo spazio unificatore.
  if (!/[^ \t\r\n]/.test(value)) return 'blank';
  // NUL e metà isolate di una coppia Unicode non si possono salvare.
  if (/\0|\p{Surrogate}/u.test(value)) return 'unstorable';
  return [...value].length > textLimit ? 'long' : undefined;
}
const freeText = (value: unknown): value is string => typeof value === 'string' && textProblem(value) === undefined;
const isReason = (value: unknown): value is StoppageReason => typeof value === 'string' && Object.hasOwn(reasonLabels, value);
export const isStoppageReport = (value: unknown): value is StoppageReport => record(value) && closed(value, 'reason description') && isReason(value.reason) && freeText(value.description);
export const isRestorationReport = (value: unknown): value is { workPerformed: string } => record(value) && closed(value, 'workPerformed') && freeText(value.workPerformed);
export const isStoppageNumber = (value: unknown): value is number => integer(value, int32);

function isRestoration(value: unknown, stoppedAt: string): value is Restoration {
  return record(value) && closed(value, 'workPerformed restoredAt') && freeText(value.workPerformed) && utc(value.restoredAt)
    && comparable(value.restoredAt) >= comparable(stoppedAt);
}
export function isStoppage(value: unknown): value is Stoppage {
  return record(value) && closed(value, 'machineId number stoppageId reason description stoppedAt restoration') && isMachineId(value.machineId)
    && isStoppageNumber(value.number) && isOrderId(value.stoppageId) && isReason(value.reason) && freeText(value.description) && utc(value.stoppedAt)
    && (value.restoration === null || isRestoration(value.restoration, value.stoppedAt));
}
export function isMachineStatus(value: unknown): value is MachineStatus {
  if (!record(value) || !closed(value, 'machineId machineName status openStoppage nextStoppageNumber') || !isMachineId(value.machineId) || !text(value.machineName, 128)) return false;
  if (value.status === 'AVAILABLE') return value.openStoppage === null && isStoppageNumber(value.nextStoppageNumber);
  return value.status === 'STOPPED' && value.nextStoppageNumber === null && isStoppage(value.openStoppage)
    && value.openStoppage.machineId === value.machineId && value.openStoppage.restoration === null;
}
export function isMachines(value: unknown): value is { machines: MachineStatus[] } {
  if (!record(value) || !closed(value, 'machines') || !Array.isArray(value.machines) || value.machines.length === 0) return false;
  const machines: unknown[] = value.machines;
  return machines.every(isMachineStatus) && distinct(machines.map(machine => machine.machineId));
}
/** Lo stato e il prossimo numero derivano dall'ultimo fermo. */
function situation(stoppages: Stoppage[]): Pick<StoppageHistory, 'status' | 'nextStoppageNumber'> {
  const last = stoppages.at(-1);
  return last && !last.restoration ? { status: 'STOPPED', nextStoppageNumber: null } : { status: 'AVAILABLE', nextStoppageNumber: (last?.number ?? 0) + 1 };
}
export function isStoppageHistory(value: unknown, machineId: string): value is StoppageHistory {
  if (!record(value) || !closed(value, 'machineId machineName status nextStoppageNumber stoppages') || value.machineId !== machineId || !text(value.machineName, 128)
    || !Array.isArray(value.stoppages)) return false;
  const stoppages: unknown[] = value.stoppages;
  // Numeri consecutivi da 1; solo l'ultimo fermo può essere aperto.
  if (!stoppages.every((item, index): item is Stoppage => isStoppage(item) && item.machineId === machineId && item.number === index + 1
    && (item.restoration !== null || index === stoppages.length - 1))) return false;
  const now = situation(stoppages);
  return value.status === now.status && value.nextStoppageNumber === now.nextStoppageNumber;
}
export const sameStoppage = (a: StoppageReport, b: StoppageReport) => a.reason === b.reason && a.description === b.description;
/** Ciò che si può registrare adesso. Fermo e ripristino hanno lo stesso numero: da solo non li distingue. */
export interface Expected { kind: 'stoppage' | 'restoration'; number: number }
export const expectedNow = ({ nextStoppageNumber, stoppages }: StoppageHistory): Expected =>
  nextStoppageNumber === null ? { kind: 'restoration', number: stoppages.length } : { kind: 'stoppage', number: nextStoppageNumber };
/** Lo storico dopo una scheda confermata. Se la scheda non lo continua, si attende la rilettura. */
export function withStoppage(history: StoppageHistory, stoppage: Stoppage): StoppageHistory {
  const stoppages = [...history.stoppages.slice(0, stoppage.number - 1), stoppage, ...history.stoppages.slice(stoppage.number)];
  const next = { ...history, stoppages, ...situation(stoppages) };
  return isStoppageHistory(next, history.machineId) ? next : history;
}
