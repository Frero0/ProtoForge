import { resourceId } from './validation';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isOrderId(value: unknown): value is string {
  return typeof value === 'string' && value.length === 36 && uuid.test(value);
}
// Solo la forma: intervallo e numero di cifre dipendono dalla quantità della commessa.
export function isPieceId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 44 && /^[A-Z0-9][A-Z0-9-]{0,31}-P[0-9]{3,10}(?![\s\S])/.test(value);
}
/** Forma del contratto: un ID ben formato ma sconosciuto lo riconosce il servizio. */
export const isMachineId = resourceId;
export const homePath = '/';
export const lotsPath = '/qualita';
export const maintenancePath = '/manutenzione';
export const stoppedMachinesPath = '/macchine-ferme';
export const orderPath = (orderId: string) => `/commesse/${orderId}`;
export const planPath = (orderId: string) => `/commesse/${orderId}/lavorazioni`;
export const outcomesPath = (orderId: string) => `/commesse/${orderId}/esiti`;
export const lotPath = (orderId: string) => `/qualita/commesse/${orderId}`;
export const piecePath = (orderId: string, pieceId: string) => `/qualita/commesse/${orderId}/pezzi/${pieceId}`;
export const machinePath = (machineId: string) => `/manutenzione/macchine/${machineId}`;
const fixed = [homePath, '/diagnostica', '/commesse', '/commesse/nuova', lotsPath, maintenancePath, stoppedMachinesPath];
// Ogni segmento variabile ha il proprio controllo: un percorso codificato o esterno non è mai ammesso.
const withIds: [RegExp, ((value: unknown) => boolean)[]][] = [
  [/^\/commesse\/([^/]+)(?:\/(?:lavorazioni|esiti))?$/, [isOrderId]],
  [/^\/commesse\/([^/]+)\/riserve\/([^/]+)$/, [isOrderId, isOrderId]],
  [/^\/qualita\/commesse\/([^/]+)$/, [isOrderId]],
  [/^\/qualita\/commesse\/([^/]+)\/pezzi\/([^/]+)$/, [isOrderId, isPieceId]],
  [/^\/manutenzione\/macchine\/([^/]+)$/, [isMachineId]],
];
export function allowedReturnPath(value: unknown): string {
  if (typeof value !== 'string') return homePath;
  if (fixed.includes(value)) return value;
  return withIds.some(([pattern, checks]) => {
    const found = pattern.exec(value);
    return !!found && checks.every((check, index) => check(found[index + 1]));
  }) ? value : homePath;
}
