import { ApiError } from '../api/client';
import type { ProblemContext } from '../api/problemText';
/** Un comando con tutto ciò che serve a riconoscerne l'esito rileggendo lo stato S. */
export interface Command<S, R> {
  name: string;
  /** Invia sempre gli stessi dati; `replay` è vera se il servizio dice che era già registrato. */
  send: () => Promise<{ result: R; replay: boolean }>;
  registered: (state: S) => R | undefined;
  /** La situazione è ancora quella di partenza: solo in questo caso si può ripetere. */
  unchanged: (state: S) => boolean;
  /** Assegnazione e completamento rileggono il piano prima di Ripeti, per non inviare un comando già superato. */
  readBeforeRepeat: boolean;
  apply: (state: S, result: R) => S;
  confirmation: (result: R, replay: boolean) => string;
  intervention?: (result: R) => string | undefined;
  /** Dopo un 412: che cosa è cambiato rispetto alla situazione inviata, appena una lettura lo mostra. */
  changes?: (state: S) => string | undefined;
  /** Precisa il testo di un rifiuto quando il solo codice non basta. */
  problem?: ProblemContext;
}
export type Outcome<R> = { kind: 'confirmed'; via: 'response' | 'reading'; result: R; replay: boolean }
  | { kind: 'refused' | 'repeatable' | 'changed' | 'uncertain'; error: unknown };
export type Stage = 'sending' | 'checking';
/** Unico meccanismo dell'esito incerto. Non invia mai da solo: `start` e `repeat` seguono un gesto della persona. */
export class CommandRun<S, R> {
  outcome?: Outcome<R>;
  constructor(readonly command: Command<S, R>, private read: (asked: boolean) => Promise<S>, private stage: (stage: Stage) => void = () => undefined) {}
  async start() { this.outcome = await this.send(); }
  async repeat() {
    if (this.outcome?.kind !== 'repeatable') return;
    if (this.command.readBeforeRepeat) {
      const checked = await this.check(this.outcome.error, true);
      if (checked.kind !== 'repeatable') { this.outcome = checked; return; }
    }
    const repeated = await this.send();
    // Un 401 o 403 riguarda solo il nuovo invio: non dice nulla del precedente.
    // Se non è nemmeno partito, resta valido ciò che si sapeva.
    if (repeated.kind === 'refused' && repeated.error instanceof ApiError && repeated.error.unsent) { this.outcome = { kind: 'uncertain', error: this.outcome.error }; return; }
    const denied = repeated.kind === 'refused' && repeated.error instanceof ApiError && ['unauthorized', 'forbidden'].includes(repeated.error.kind);
    this.outcome = denied ? { kind: 'uncertain', error: repeated.error } : repeated;
  }
  /** Una lettura successiva può chiarire un esito ancora incerto. Restituisce true se l'esito è cambiato. */
  observe(state: S): boolean {
    const previous = this.outcome;
    if (previous?.kind !== 'repeatable' && previous?.kind !== 'uncertain') return false;
    this.outcome = this.judge(state, previous.error);
    return this.outcome.kind !== previous.kind;
  }
  private async send(): Promise<Outcome<R>> {
    this.stage('sending');
    try { return { kind: 'confirmed', via: 'response', ...await this.command.send() }; }
    catch (error) {
      return error instanceof ApiError && error.outcomeUnconfirmed ? this.check(error, false) : { kind: 'refused', error };
    }
  }
  private async check(error: unknown, asked: boolean): Promise<Outcome<R>> {
    this.stage('checking');
    try { return this.judge(await this.read(asked), error); } catch { return { kind: 'uncertain', error }; }
  }
  private judge(state: S, error: unknown): Outcome<R> {
    const result = this.command.registered(state);
    if (result !== undefined) return { kind: 'confirmed', via: 'reading', result, replay: false };
    return { kind: this.command.unchanged(state) ? 'repeatable' : 'changed', error };
  }
}
