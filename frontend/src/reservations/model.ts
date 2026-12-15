import { isOrderId } from '../routing';
export type MaterialLine = { materialCode: string; quantity: string; unit: 'PCE' | 'KG' };
export type Shortage = { materialCode: string; requested: string; available: string; unit: 'PCE' | 'KG' };
export type Demand = { specificationId: string; specificationRevision: number; recipeRevision: number;
  orderQuantity: number; perPiece: MaterialLine[]; lines: MaterialLine[]; capturedAt: string };
export type Decision = { requestId: string; workOrderId: string; reservationId?: string;
  status: 'RESERVED' | 'REJECTED' | 'RELEASED'; version: number; lines: MaterialLine[];
  createdAt: string; updatedAt: string; reasonCode?: string; shortages?: Shortage[]; blockingRequestId?: string };
export type Attempt = { requestId: string; workOrderId: string; intent: 'RESERVE' | 'RELEASE';
  status: 'PENDING' | 'UNKNOWN' | 'RESERVED' | 'REJECTED' | 'RELEASE_PENDING' | 'RELEASED';
  localVersion: number; demand: Demand; lastObserved?: Decision; technicalCause?: string; createdAt: string; updatedAt: string };
export type RejectionProblem = { code: string; status: number; requestId: string; decision: Decision;
  shortages?: Shortage[]; blockingRequestId?: string };
export const terminal = (status: Attempt['status']) => status === 'REJECTED' || status === 'RELEASED';
export const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
// Il confronto non dipende dall'ordine delle proprietà JSON o delle righe materiali.
export function sameObservation(a: unknown, b: unknown): boolean {
  if (typeof a === 'string' && typeof b === 'string' && isOrderId(a) && isOrderId(b)) return sameId(a, b);
  if (Array.isArray(a) && Array.isArray(b)) {
    const sorted = (values: unknown[]) => values.every(v => record(v) && typeof v.materialCode === 'string')
      ? [...values].sort((x, y) => String((x as MaterialLine).materialCode).localeCompare(String((y as MaterialLine).materialCode))) : values;
    const aa = sorted(a); const bb = sorted(b);
    return aa.length === bb.length && aa.every((v, i) => sameObservation(v, bb[i]));
  }
  if (record(a) && record(b)) return Object.keys(a).length === Object.keys(b).length
    && Object.keys(a).every(k => Object.hasOwn(b, k) && sameObservation(a[k], b[k]));
  return a === b;
}
export const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
function closed(value: Record<string, unknown>, fields: string) { return Object.keys(value).every(key => fields.split(' ').includes(key)); }
function matches(value: unknown, pattern: RegExp): value is string { return typeof value === 'string' && pattern.test(value); }
const code = (v: unknown) => matches(v, /^[A-Z0-9][A-Z0-9-]{0,63}(?![\s\S])/);
const integer = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= max;
const utc = (v: unknown): v is string => matches(v, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z(?![\s\S])/) && Number.isFinite(Date.parse(v));
const amount = (v: unknown): v is string => matches(v, /^(?:0|[1-9][0-9]{0,14})\.[0-9]{3}(?![\s\S])/);
const units = (v: unknown): v is 'PCE' | 'KG' => v === 'PCE' || v === 'KG';
// Millesimi interi: nessuna perdita di precisione nelle quantità canoniche.
const milli = (value: string) => BigInt(value.replace('.', ''));
function lines(value: unknown): value is MaterialLine[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 100
    && value.every(line => record(line) && closed(line, 'materialCode quantity unit') && code(line.materialCode)
      && units(line.unit) && amount(line.quantity) && line.quantity !== '0.000' && (line.unit !== 'PCE' || line.quantity.endsWith('.000')))
    && new Set(value.map(line => line.materialCode)).size === value.length;
}
export function equalLines(a: MaterialLine[], b: MaterialLine[]) {
  return a.length === b.length && a.every(line => b.some(other => line.materialCode === other.materialCode && line.unit === other.unit && line.quantity === other.quantity));
}
export function isDemand(value: unknown): value is Demand {
  if (!record(value) || !closed(value, 'specificationId specificationRevision recipeRevision orderQuantity perPiece lines capturedAt')
    || !code(value.specificationId) || !integer(value.specificationRevision, 2147483647) || !integer(value.recipeRevision, 2147483647)
    || !integer(value.orderQuantity, 2147483647) || !utc(value.capturedAt) || !lines(value.perPiece) || !lines(value.lines)) return false;
  const total = value.lines; const count = BigInt(value.orderQuantity);
  return total.length === value.perPiece.length && value.perPiece.every(per => total.some(line => per.materialCode === line.materialCode
    && per.unit === line.unit && milli(per.quantity) * count === milli(line.quantity)));
}
export function isDecision(value: unknown): value is Decision {
  if (!record(value) || !closed(value, 'requestId workOrderId reservationId status version lines createdAt updatedAt reasonCode shortages blockingRequestId')
    || !isOrderId(value.requestId) || !isOrderId(value.workOrderId) || !lines(value.lines)
    || !utc(value.createdAt) || !utc(value.updatedAt) || Date.parse(value.createdAt) > Date.parse(value.updatedAt)) return false;
  if (value.status === 'RESERVED' || value.status === 'RELEASED') return isOrderId(value.reservationId)
    && value.version === (value.status === 'RELEASED' ? 2 : 1) && !('reasonCode' in value || 'shortages' in value || 'blockingRequestId' in value);
  if (value.status !== 'REJECTED' || value.version !== 1 || 'reservationId' in value || value.createdAt !== value.updatedAt
    || !['INSUFFICIENT_STOCK', 'MATERIAL_NOT_USABLE', 'ACTIVE_RESERVATION_EXISTS'].includes(String(value.reasonCode))) return false;
  if ('blockingRequestId' in value && (!isOrderId(value.blockingRequestId) || sameId(value.requestId, value.blockingRequestId))) return false;
  if (value.reasonCode === 'ACTIVE_RESERVATION_EXISTS' && !isOrderId(value.blockingRequestId)) return false;
  if (value.reasonCode === 'INSUFFICIENT_STOCK' && !('shortages' in value)) return false;
  const requested = value.lines;
  if ('shortages' in value) {
    if (!Array.isArray(value.shortages) || value.shortages.length === 0 || value.shortages.length > 100) return false;
    if (!value.shortages.every(s => record(s) && closed(s, 'materialCode unit requested available') && code(s.materialCode) && units(s.unit)
      && amount(s.requested) && amount(s.available) && milli(s.available) < milli(s.requested)
      && (s.unit !== 'PCE' || (s.requested.endsWith('.000') && s.available.endsWith('.000')))
      && requested.some(line => line.materialCode === s.materialCode && line.unit === s.unit && line.quantity === s.requested))) return false;
    if (new Set(value.shortages.map(s => s.materialCode)).size !== value.shortages.length) return false;
  }
  return true;
}
export const technicalCauses: Record<string, string> = {
  DEPENDENCY_TIMEOUT: 'Magazzino non ha risposto entro il tempo previsto.',
  DEPENDENCY_UNAVAILABLE: 'Magazzino non è raggiungibile.',
  DEPENDENCY_AUTHORIZATION_FAILED: 'Produzione non riesce ad autorizzarsi presso Magazzino.',
  DEPENDENCY_PROTOCOL_ERROR: 'La risposta di Magazzino non è coerente con il tentativo.',
  DEPENDENCY_REJECTED_REQUEST: 'Magazzino ha rifiutato la richiesta interna: occorre controllare la configurazione.',
  LOCAL_PERSISTENCE_UNAVAILABLE: 'Produzione non ha potuto registrare con affidabilità lo stato.',
};
export function isAttempt(value: unknown, orderId: string, requestId?: string): value is Attempt {
  if (!record(value) || !closed(value, 'requestId workOrderId intent status localVersion demand lastObserved technicalCause createdAt updatedAt')
    || !isOrderId(value.requestId) || !isOrderId(value.workOrderId) || !sameId(orderId, value.workOrderId)
    || (requestId !== undefined && !sameId(requestId, value.requestId)) || !integer(value.localVersion)
    || !utc(value.createdAt) || !utc(value.updatedAt) || !isDemand(value.demand)
    || !['PENDING', 'UNKNOWN', 'RESERVED', 'REJECTED', 'RELEASE_PENDING', 'RELEASED'].includes(String(value.status))) return false;
  const releasing = value.status === 'RELEASE_PENDING' || value.status === 'RELEASED';
  if (value.intent !== (releasing ? 'RELEASE' : 'RESERVE')) return false;
  if ('technicalCause' in value && (typeof value.technicalCause !== 'string' || !Object.hasOwn(technicalCauses, value.technicalCause))) return false;
  if (value.status === 'UNKNOWN' && !('technicalCause' in value)) return false;
  if (value.status === 'PENDING' && 'lastObserved' in value) return false;
  const final = ['RESERVED', 'REJECTED', 'RELEASED'].includes(String(value.status));
  if (final && 'technicalCause' in value) return false;
  if ((final || releasing) && !('lastObserved' in value)) return false;
  if ('lastObserved' in value) {
    const observed = value.lastObserved;
    if (!isDecision(observed) || !sameId(observed.requestId, value.requestId) || !sameId(observed.workOrderId, orderId)
      || !equalLines(observed.lines, value.demand.lines)) return false;
    if ((final && observed.status !== value.status) || (value.status === 'RELEASE_PENDING' && observed.status !== 'RESERVED')) return false;
  }
  return true;
}
export function isPersistedRejection(value: unknown, orderId: string, expectedLines?: MaterialLine[]): value is RejectionProblem {
  if (!record(value) || !closed(value, 'type title status code detail instance requestId stateUrl shortages blockingRequestId decision')
    || typeof value.type !== 'string' || typeof value.title !== 'string' || !value.title
    || typeof value.stateUrl !== 'string' || !isOrderId(value.requestId) || !isDecision(value.decision)) return false;
  const d = value.decision;
  return d.status === 'REJECTED' && value.code === d.reasonCode && sameId(d.workOrderId, orderId) && sameId(value.requestId, d.requestId)
    && value.status === (d.reasonCode === 'MATERIAL_NOT_USABLE' ? 422 : 409)
    && (!expectedLines || equalLines(d.lines, expectedLines))
    && ((!('shortages' in value) && !d.shortages) || (Array.isArray(value.shortages) && value.shortages.length === d.shortages?.length
      && d.shortages.every(line => value.shortages instanceof Array && value.shortages.some(other => record(other)
        && Object.keys(other).length === 4 && other.materialCode === line.materialCode && other.unit === line.unit
        && other.requested === line.requested && other.available === line.available))))
    && (d.blockingRequestId ? isOrderId(value.blockingRequestId) && sameId(d.blockingRequestId, value.blockingRequestId) : !('blockingRequestId' in value));
}
