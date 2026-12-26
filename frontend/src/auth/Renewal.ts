import { ErrorResponse, type User, type UserManager } from 'oidc-client-ts';
/** Quanto prima della scadenza si rinnova, ogni quanto si riprova e quanto si insiste al ritorno con il token scaduto. */
export const renewBefore = 60000; export const retryEvery = 5000; export const graceOnReturn = 30000;
/** Più ampio delle altre richieste: una risposta scartata troppo presto equivale a una risposta persa. */
const renewalTimeout = 15;
// I timer si fermano con il PC sospeso: l'orologio si ricontrolla comunque a questo intervallo.
const clockCheck = 5000;
export type RenewalResult = 'renewed' | 'unavailable' | 'ended';
/** failing: l'ultimo tentativo non è riuscito; last: il token arriva alla durata massima della sessione. */
export type RenewalPhase = 'regular' | 'failing' | 'last';
const refused = (error: unknown) => error instanceof ErrorResponse && error.error === 'invalid_grant';
/**
 * Unico punto che rinnova la sessione. Il refresh token vale una volta sola: un rinnovo alla volta,
 * e chi arriva mentre è in corso ne attende l'esito. Dopo `stop` nulla riporta la persona in memoria.
 */
export class Renewal {
  private user: User | null = null;
  private running?: Promise<RenewalResult>;
  private timer?: ReturnType<typeof setTimeout>;
  /** Presente solo mentre un rinnovo automatico è dovuto: oltre questo istante la sessione finisce. */
  private deadline?: number;
  private retryAt = 0;
  private phase: RenewalPhase = 'regular';
  private stopped = false;
  private waiting: ((token: string | undefined) => void)[] = [];
  constructor(private manager: Pick<UserManager, 'signinSilent' | 'removeUser'>,
    private events: { ended: () => void; phase: (phase: RenewalPhase) => void }) {}

  start() { document.addEventListener('visibilitychange', this.check); this.check(); }
  pause() { document.removeEventListener('visibilitychange', this.check); clearTimeout(this.timer); }
  stop() {
    this.stopped = true; this.user = null; clearTimeout(this.timer);
    this.answer(undefined);
  }
  /** Utente appena entrato o appena rinnovato. */
  follow(user: User) {
    if (this.stopped || user === this.user) return;
    this.user = user; this.deadline = undefined; this.retryAt = 0;
    // Vicino alla durata massima Keycloak accorcia il token: rinnovarlo ancora non sposterebbe la scadenza.
    this.enter(this.expiry() - Date.now() < renewBefore + 2000 ? 'last' : 'regular');
    this.answer(user.access_token); this.check();
  }
  /** Subito il token se è valido; se è scaduto attende il rinnovo. Senza sessione non c'è token. */
  token(): string | undefined | Promise<string | undefined> {
    if (!this.user) return undefined;
    if (Date.now() < this.expiry()) return this.user.access_token;
    return new Promise(resolve => { this.waiting.push(resolve); this.check(); });
  }
  renew(): Promise<RenewalResult> {
    this.running ??= this.attempt().finally(() => { this.running = undefined; this.check(); });
    return this.running;
  }

  private expiry() { return this.user?.expires_at === undefined ? Infinity : this.user.expires_at * 1000; }
  private check = () => {
    clearTimeout(this.timer);
    if (!this.user || this.expiry() === Infinity) return;
    const now = Date.now();
    if (this.deadline === undefined) {
      const due = this.phase === 'last' ? this.expiry() : this.expiry() - renewBefore;
      if (now < due) return this.wait(due - now);
      this.deadline = this.phase === 'last' ? now : Math.max(this.expiry(), now + graceOnReturn);
    }
    if (now >= this.deadline) return this.end();
    if (!this.running && now >= this.retryAt) void this.renew();
    this.wait(this.running ? this.deadline - now : Math.min(this.deadline, this.retryAt) - now);
  };
  private wait(ms: number) { clearTimeout(this.timer); this.timer = setTimeout(this.check, Math.min(ms, clockCheck)); }
  private async attempt(): Promise<RenewalResult> {
    // Senza refresh token la libreria tenterebbe una pagina nascosta, che qui non è configurata.
    if (!this.user?.refresh_token) { this.end(); return 'ended'; }
    try {
      const user = await this.manager.signinSilent({ silentRequestTimeoutInSeconds: renewalTimeout });
      if (this.stopped) { await this.manager.removeUser(); return 'ended'; }
      if (!user) { this.end(); return 'ended'; }
      this.follow(user); return 'renewed';
    } catch (error) {
      if (this.stopped) return 'ended';
      if (refused(error)) { this.end(); return 'ended'; }
      this.retryAt = Date.now() + retryEvery; this.enter('failing'); return 'unavailable';
    }
  }
  private enter(phase: RenewalPhase) { if (phase !== this.phase) { this.phase = phase; this.events.phase(phase); } }
  private answer(token: string | undefined) { for (const resolve of this.waiting.splice(0)) resolve(token); }
  private end() { if (this.stopped) return; this.stop(); this.events.ended(); }
}
