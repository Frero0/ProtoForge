import type { ApiClient } from '../api/client';
import { ApiError } from '../api/client';
import { readReservation, reservationCommand, type ReservationResult } from '../api/materialReservations';
import { isOrderId } from '../routing';
import { record, sameId, terminal, type Attempt } from './model';
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type LocalReservation = { command?: { key: string; state: 'available' | 'uncertain' | 'bound'; requestId?: string }; lastRequestId?: string };
export const storageKey = (orderId: string) => `protoforge.material-reservation.${orderId.toLowerCase()}`;
const storageError = () => new Error('Memoria locale non disponibile o dati della riserva non validi.');
export function readLocal(orderId: string, storage: StoragePort): LocalReservation {
  try {
    const raw = storage.getItem(storageKey(orderId)); if (!raw) return {};
    const value: unknown = JSON.parse(raw);
    if (!record(value) || Object.keys(value).some(k => !['command', 'lastRequestId'].includes(k))
      || ('lastRequestId' in value && !isOrderId(value.lastRequestId))) throw storageError();
    if ('command' in value) {
      const c = value.command;
      if (!record(c) || Object.keys(c).some(k => !['key', 'state', 'requestId'].includes(k)) || !isOrderId(c.key)
        || !['available', 'uncertain', 'bound'].includes(String(c.state))
        || (c.state === 'bound' ? !isOrderId(c.requestId) : 'requestId' in c)) throw storageError();
    }
    return value as LocalReservation;
  } catch { throw storageError(); }
}
function save(orderId: string, storage: StoragePort, value: LocalReservation) {
  try { storage.setItem(storageKey(orderId), JSON.stringify(value)); } catch { throw storageError(); }
}
export class ReservationWorkflow {
  private busy = false;
  storageWarning?: Error;
  constructor(private api: ApiClient, private orderId: string, private storage: StoragePort,
    private uuid: () => string = () => crypto.randomUUID()) {}
  private observe(attempt: Attempt, key?: string) {
    const local = readLocal(this.orderId, this.storage);
    // Il collegamento può indicare il bloccante; la chiave libera non gli appartiene.
    if (key && local.command?.key === key) local.command = { key, state: 'bound', requestId: attempt.requestId };
    if (local.command?.requestId && sameId(local.command.requestId, attempt.requestId) && terminal(attempt.status)) delete local.command;
    local.lastRequestId = local.command?.requestId ?? attempt.requestId; save(this.orderId, this.storage, local);
    return attempt;
  }
  private rememberKnown(attempt: Attempt) {
    // L'ID viene dall'URL: la memoria del browser non è un prerequisito delle API del tentativo.
    try { this.observe(attempt); this.storageWarning = undefined; }
    catch { this.storageWarning = storageError(); }
  }
  async read(id: string, signal?: AbortSignal) {
    const data = await readReservation(this.api, this.orderId, id, signal);
    if (!signal?.aborted) this.rememberKnown(data);
    return data;
  }
  async request(): Promise<ReservationResult | undefined> {
    if (this.busy) return;
    this.busy = true;
    try {
      const local = readLocal(this.orderId, this.storage);
      if (local.command?.requestId) {
        return { kind: 'attempt', attempt: await this.read(local.command.requestId), httpStatus: 200 };
      }
      const key = local.command?.key ?? this.uuid();
      const previouslyUncertain = local.command?.state === 'uncertain';
      if (!isOrderId(key)) throw storageError();
      local.command = { key, state: 'uncertain' }; save(this.orderId, this.storage, local);
      try {
        const result = await reservationCommand(this.api, this.orderId, 'request', key);
        if (result.kind === 'blocked') {
          save(this.orderId, this.storage, { command: { key, state: 'available' }, lastRequestId: result.requestId });
        } else if (result.kind === 'attempt') this.observe(result.attempt, key);
        else save(this.orderId, this.storage, { lastRequestId: result.decision.requestId });
        return result;
      } catch (error) {
        if (error instanceof ApiError && error.outcomeUnconfirmed && isOrderId(error.requestId) && record(error.problem)
          && error.problem.status === error.status && typeof error.problem.type === 'string' && typeof error.problem.title === 'string'
          && error.problem.stateUrl === `/api/production/work-orders/${this.orderId}/material-reservations/${error.requestId}`) {
          local.command = { key, state: 'bound', requestId: error.requestId }; local.lastRequestId = error.requestId;
          save(this.orderId, this.storage, local);
        } else if (error instanceof ApiError && error.code === 'IDEMPOTENCY_KEY_REUSED' && !error.outcomeUnconfirmed) {
          delete local.command; save(this.orderId, this.storage, local);
        } else if (error instanceof ApiError && !error.outcomeUnconfirmed) {
          const unresolved = previouslyUncertain && (error.kind === 'unauthorized' || error.kind === 'forbidden');
          local.command = { key, state: unresolved ? 'uncertain' : 'available' }; save(this.orderId, this.storage, local);
        }
        throw error;
      }
    } finally { this.busy = false; }
  }
  async reconcile(id: string) { return this.change(id, 'reconcile'); }
  async release(id: string) { return this.change(id, 'release'); }
  private async change(id: string, operation: 'reconcile' | 'release'): Promise<ReservationResult | undefined> {
    if (this.busy) return;
    this.busy = true;
    try {
      const latest = await this.read(id).catch(error => {
        // Senza sessione si ferma già questa lettura: il comando non è partito.
        throw error instanceof ApiError && error.kind === 'unauthorized' ? new ApiError('unauthorized', error.status, { unsent: true }) : error;
      });
      if (terminal(latest.status) || (operation === 'reconcile' && latest.status === 'RESERVED')
        || (operation === 'release' && latest.status !== 'RESERVED')) return { kind: 'attempt', attempt: latest, httpStatus: 200 };
      const result = await reservationCommand(this.api, this.orderId, operation, id);
      if (result.kind === 'attempt') this.rememberKnown(result.attempt);
      return result;
    } finally { this.busy = false; }
  }
}
