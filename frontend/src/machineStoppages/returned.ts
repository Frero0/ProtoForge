import type { MachineStoppage } from './model';
export interface Followed { items?: MachineStoppage[]; returned: MachineStoppage[] }
/**
 * Confronto fra due letture riuscite: chi non compare più è tornata in servizio, chi ricompare perde l'avviso.
 * Un altro `stoppedAt` è un nuovo fermo della stessa macchina, che resta ferma: nessun avviso.
 */
export function follow({ items = [], returned }: Followed, now: MachineStoppage[]): Followed {
  const stopped = new Set(now.map(item => item.machineId));
  return { items: now, returned: [...returned, ...items].filter(item => !stopped.has(item.machineId)) };
}
