import { ApiError } from '../api/client';
export const interval = 5000;
export const retryDelays = [10000, 20000, 30000];
/** stop: non arriverà altro; wait: risposta normale, si rilegge fra 5 secondi; retry: errore temporaneo. */
export type Reaction = 'stop' | 'wait' | 'retry';
export interface ReaderState<T> { data?: T; error?: unknown; loading: boolean; updatedAt?: number }
export interface ReaderOptions<T> {
  read: (signal: AbortSignal, current: T | undefined) => Promise<T>;
  periodic: boolean;
  /** Una sola lettura automatica, riuscita o no: poi legge solo `refresh`. Senza, una lettura non periodica fallita riparte al ritorno sulla scheda. */
  once?: boolean;
  finished: (data: T) => boolean;
  expired: () => boolean;
  changed: (state: ReaderState<T>) => void;
}
export class Superseded extends Error { constructor() { super('Lettura superata'); this.name = 'Superseded'; } }
const definitive = ['ORDER_NOT_FOUND', 'PIECE_NOT_FOUND', 'MACHINE_NOT_FOUND', 'VALIDATION_ERROR'];
export function reactionTo(error: unknown): Reaction {
  if (!(error instanceof ApiError)) return 'retry';
  if (error.kind === 'unauthorized' || error.kind === 'forbidden') return 'stop';
  if (error.kind !== 'client') return 'retry';
  if (error.code === 'LOT_NOT_FOUND') return 'wait';
  return definitive.includes(error.code ?? '') ? 'stop' : 'retry';
}
/**
 * Unico meccanismo di lettura delle pagine di lavorazioni, esiti, Qualità, Manutenzione e macchine ferme.
 * Una lettura alla volta; quelle avviate dalla pagina si fermano prima che il token scada,
 * quelle chieste dalla persona partono comunque. Un comando trattiene la lettura: ciò che è
 * partito prima del comando non può sovrascrivere lo stato successivo.
 */
export class Reader<T> {
  private state: ReaderState<T> = { loading: true };
  private timer?: ReturnType<typeof setTimeout>;
  private controller?: AbortController;
  private failures = 0;
  private stopped = false;
  private held = false;
  /** Lettura dovuta e saltata perché il token era in scadenza: parte dopo il rinnovo. */
  private skipped = false;
  private attempted = false;
  private disposed = false;
  constructor(private options: ReaderOptions<T>) {}

  start() {
    document.addEventListener('visibilitychange', this.visibility);
    this.automatic();
  }
  dispose() {
    this.disposed = true;
    document.removeEventListener('visibilitychange', this.visibility);
    this.cancel();
  }
  /** Aggiorna: parte anche dopo uno stop o con il token scaduto, perché la chiede la persona. */
  refresh() {
    if (this.held || this.disposed) return;
    this.emit({ loading: true });
    this.attempt();
  }
  hold() {
    this.held = true; this.cancel();
    if (this.state.loading) this.emit({ loading: false });
  }
  release(readNow: boolean) {
    this.held = false;
    if (this.disposed) return;
    this.skipped ||= readNow;
    if (this.skipped && !this.options.expired()) this.attempt(); else this.schedule();
  }
  /** Il token è stato rinnovato: si recupera soltanto una lettura saltata. */
  resume() {
    if (!this.skipped || this.held || this.disposed || this.controller || this.options.expired()) return;
    if (!this.options.periodic || !document.hidden) this.attempt();
  }
  /** Lettura durante un comando trattenuto; `asked` è vera se l'ha chiesta la persona. */
  async readDuringCommand(asked: boolean, read = this.options.read): Promise<T> {
    if (this.disposed) throw new Superseded();
    if (!asked && this.options.expired()) throw new ApiError('unauthorized');
    return this.perform(read);
  }
  /** Stato già confermato dalla risposta di un comando, in attesa della prossima lettura. */
  update(change: (data: T) => T) {
    if (!this.disposed && this.state.data !== undefined) this.emit({ data: change(this.state.data) });
  }

  private visibility = () => {
    if (document.hidden) this.clearTimer(); else this.automatic();
  };
  private automatic() {
    if (this.disposed || this.held || this.stopped || this.controller) return;
    if (this.options.once && this.attempted) return;
    if (this.options.periodic && document.hidden) return;
    if (!this.options.periodic && this.state.updatedAt !== undefined) return;
    if (this.options.expired()) { this.skipped = true; if (this.state.loading) this.emit({ loading: false }); return; }
    this.attempt();
  }
  private attempt() { this.skipped = false; this.attempted = true; void this.perform(this.options.read).then(() => this.schedule(), () => this.schedule()); }
  private async perform(read: ReaderOptions<T>['read']): Promise<T> {
    this.cancel();
    const controller = new AbortController(); this.controller = controller;
    try {
      const data = await read(controller.signal, this.state.data);
      if (this.controller !== controller) throw new Superseded();
      this.controller = undefined; this.failures = 0; this.stopped = this.options.finished(data);
      this.emit({ data, error: undefined, loading: false, updatedAt: Date.now() });
      return data;
    } catch (error) {
      if (this.controller !== controller) throw new Superseded();
      this.controller = undefined;
      const reaction = reactionTo(error);
      this.stopped = reaction === 'stop'; this.failures = reaction === 'retry' ? this.failures + 1 : 0;
      this.emit({ error, loading: false });
      throw error;
    }
  }
  private schedule() {
    this.clearTimer();
    if (this.disposed || this.held || this.stopped || this.controller || !this.options.periodic || document.hidden) return;
    const delay = this.failures === 0 ? interval : retryDelays[Math.min(this.failures, retryDelays.length) - 1];
    this.timer = setTimeout(() => this.automatic(), delay);
  }
  private clearTimer() { clearTimeout(this.timer); this.timer = undefined; }
  private cancel() { this.clearTimer(); const running = this.controller; this.controller = undefined; running?.abort(); }
  private emit(change: Partial<ReaderState<T>>) {
    if (this.disposed) return;
    this.state = { ...this.state, ...change }; this.options.changed(this.state);
  }
}
