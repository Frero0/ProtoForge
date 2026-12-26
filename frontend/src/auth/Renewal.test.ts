import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorResponse, ErrorTimeout, User } from 'oidc-client-ts';
import { Renewal, type RenewalPhase } from './Renewal';
import { createUserManager } from './oidc';
const now = Date.parse('2026-12-26T10:00:00Z');
const user = (name: string, seconds: number, refresh: string | null = `refresh-${name}`) => new User({ access_token: `access-${name}`, refresh_token: refresh ?? undefined, token_type: 'Bearer',
  expires_at: Math.floor(Date.now() / 1000) + seconds, profile: { sub: 'demo', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } });
const refusal = () => new ErrorResponse({ error: 'invalid_grant' });
const signinSilent = vi.fn<(args?: object) => Promise<User | null>>(); const removeUser = vi.fn<() => Promise<void>>(); const ended = vi.fn(); const phases: RenewalPhase[] = [];
let renewal: Renewal; let hidden = false;
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const visibility = (value: boolean) => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); };
/** Risposta che arriva quando lo decide la prova. */
function pending() { let resolve!: (value: User) => void; let reject!: (error: unknown) => void; signinSilent.mockImplementationOnce(() => new Promise((yes, no) => { resolve = yes; reject = no; })); return { resolve: (value: User) => resolve(value), reject: (error: unknown) => reject(error) }; }
beforeEach(() => {
  vi.useFakeTimers({ now }); hidden = false; phases.length = 0; ended.mockReset(); removeUser.mockReset().mockResolvedValue(undefined);
  signinSilent.mockReset().mockImplementation(() => Promise.resolve(user(`rinnovato-${signinSilent.mock.calls.length}`, 300)));
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  renewal = new Renewal({ signinSilent, removeUser }, { ended, phase: value => phases.push(value) }); renewal.start();
});
afterEach(() => { renewal.pause(); expect(vi.getTimerCount()).toBe(0); vi.useRealTimers(); });
describe('soglia e un solo rinnovo alla volta', () => {
  it('parte quando mancano 60 secondi, non prima, e poi segue la nuova scadenza', async () => {
    renewal.follow(user('primo', 300)); await pass(239999); expect(signinSilent).not.toHaveBeenCalled(); await pass(1); expect(signinSilent).toHaveBeenCalledOnce();
    expect(renewal.token()).toBe('access-rinnovato-1'); await pass(239999); expect(signinSilent).toHaveBeenCalledOnce(); await pass(1); expect(signinSilent).toHaveBeenCalledTimes(2); expect(ended).not.toHaveBeenCalled();
  });
  it('rinnovo automatico e richiesta della persona insieme: una sola richiesta, lo stesso esito', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); await pass(240000); const first = renewal.renew(); const second = renewal.renew();
    expect(signinSilent).toHaveBeenCalledOnce(); answer.resolve(user('unico', 300)); expect(await Promise.all([first, second])).toEqual(['renewed', 'renewed']);
    expect(signinSilent).toHaveBeenCalledOnce(); expect(renewal.token()).toBe('access-unico');
  });
  it('richieste concorrenti che falliscono: un solo tentativo e lo stesso esito', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); const both = [renewal.renew(), renewal.renew()]; answer.reject(refusal());
    expect(await Promise.all(both)).toEqual(['ended', 'ended']); expect(signinSilent).toHaveBeenCalledOnce(); expect(ended).toHaveBeenCalledOnce();
  });
  it('un controllo lontano dalla scadenza sposta il rinnovo automatico', async () => {
    renewal.follow(user('primo', 300)); await pass(100000); expect(await renewal.renew()).toBe('renewed'); await pass(239999); expect(signinSilent).toHaveBeenCalledOnce(); await pass(1); expect(signinSilent).toHaveBeenCalledTimes(2);
  });
  it('dà alla libreria 15 secondi a ogni rinnovo', async () => {
    renewal.follow(user('primo', 300)); await renewal.renew(); expect(signinSilent).toHaveBeenCalledWith({ silentRequestTimeoutInSeconds: 15 });
  });
});
describe('guasti temporanei e rifiuti', () => {
  it.each([['rete', () => new TypeError('rete')], ['timeout', () => new ErrorTimeout('scaduto')], ['5xx senza codice', () => new Error('Service Unavailable (503)')],
    ['5xx con un altro codice OAuth', () => new ErrorResponse({ error: 'server_error' })], ['risposta non leggibile', () => new SyntaxError('JSON')]])('%s: riprova ogni 5 secondi e riprende', async (_name, error) => {
    signinSilent.mockRejectedValueOnce(error()).mockRejectedValueOnce(error()); renewal.follow(user('primo', 300)); await pass(240000); expect(signinSilent).toHaveBeenCalledOnce();
    expect(renewal.token()).toBe('access-primo'); await pass(4999); expect(signinSilent).toHaveBeenCalledOnce(); await pass(1); expect(signinSilent).toHaveBeenCalledTimes(2);
    await pass(5000); expect(signinSilent).toHaveBeenCalledTimes(3); expect(renewal.token()).toBe('access-rinnovato-3'); expect(phases).toEqual(['failing', 'regular']); expect(ended).not.toHaveBeenCalled();
  });
  it('se non torna, prova finché il token vale e poi la sessione finisce', async () => {
    signinSilent.mockRejectedValue(new TypeError('rete')); renewal.follow(user('primo', 300)); await pass(299999); expect(signinSilent).toHaveBeenCalledTimes(12); expect(ended).not.toHaveBeenCalled(); expect(renewal.token()).toBe('access-primo');
    await pass(1); expect(ended).toHaveBeenCalledOnce(); expect(renewal.token()).toBeUndefined(); await pass(600000); expect(signinSilent).toHaveBeenCalledTimes(12);
  });
  it('risposta persa: il tentativo successivo è rifiutato e non si ripete', async () => {
    signinSilent.mockRejectedValueOnce(new ErrorTimeout('persa')).mockRejectedValueOnce(refusal()); renewal.follow(user('primo', 300)); await pass(245000); expect(ended).toHaveBeenCalledOnce(); await pass(600000); expect(signinSilent).toHaveBeenCalledTimes(2);
  });
  it('invalid_grant è definitivo, anche con il token di accesso ancora valido', async () => {
    signinSilent.mockRejectedValueOnce(refusal()); renewal.follow(user('primo', 300)); await pass(240000); expect(ended).toHaveBeenCalledOnce(); expect(renewal.token()).toBeUndefined(); expect(await renewal.renew()).toBe('ended'); expect(signinSilent).toHaveBeenCalledOnce();
  });
  it('senza refresh token finisce senza richieste e senza pagina nascosta', async () => {
    renewal.follow(user('primo', 300, null)); await pass(240000); expect(ended).toHaveBeenCalledOnce(); expect(signinSilent).not.toHaveBeenCalled();
  });
  it('un controllo fallito lontano dalla scadenza non avvia tentativi ripetuti', async () => {
    signinSilent.mockRejectedValueOnce(new TypeError('rete')); renewal.follow(user('primo', 300)); expect(await renewal.renew()).toBe('unavailable'); await pass(239999); expect(signinSilent).toHaveBeenCalledOnce(); await pass(1); expect(signinSilent).toHaveBeenCalledTimes(2);
  });
});
describe('durata massima della sessione', () => {
  it('un token accorciato fino alla fine della sessione non si rinnova di nuovo', async () => {
    signinSilent.mockImplementation(() => Promise.resolve(user('ultimo', 60))); renewal.follow(user('primo', 300)); await pass(240000); expect(signinSilent).toHaveBeenCalledOnce(); expect(phases).toEqual(['last']);
    await pass(59999); expect(renewal.token()).toBe('access-ultimo'); expect(ended).not.toHaveBeenCalled(); await pass(1); expect(ended).toHaveBeenCalledOnce(); await pass(600000); expect(signinSilent).toHaveBeenCalledOnce();
  });
  it('un token accorciato ma ancora lungo si rinnova una volta sola', async () => {
    const end = now + 320000; signinSilent.mockImplementation(() => Promise.resolve(user('corto', Math.floor((end - Date.now()) / 1000)))); renewal.follow(user('primo', 300));
    await pass(319999); expect(signinSilent).toHaveBeenCalledTimes(2); expect(ended).not.toHaveBeenCalled(); await pass(1); expect(ended).toHaveBeenCalledOnce(); expect(signinSilent).toHaveBeenCalledTimes(2);
  });
});
describe('scheda nascosta e PC sospeso', () => {
  it('al ritorno con il token scaduto rinnova subito', async () => {
    renewal.follow(user('primo', 300)); visibility(true); vi.setSystemTime(now + 900000); visibility(false); await pass(0); expect(signinSilent).toHaveBeenCalledOnce(); expect(renewal.token()).toBe('access-rinnovato-1');
  });
  it('se il PC si riattiva con la scheda visibile se ne accorge entro 5 secondi', async () => {
    renewal.follow(user('primo', 300)); await pass(10000); vi.setSystemTime(now + 900000); await pass(5000); expect(signinSilent).toHaveBeenCalledOnce();
  });
  it('al ritorno con la rete lenta riprova per al massimo 30 secondi', async () => {
    signinSilent.mockRejectedValue(new TypeError('rete')); renewal.follow(user('primo', 300)); visibility(true); vi.setSystemTime(now + 900000); visibility(false); await pass(29999); expect(ended).not.toHaveBeenCalled(); expect(signinSilent).toHaveBeenCalledTimes(6);
    await pass(1); expect(ended).toHaveBeenCalledOnce(); await pass(60000); expect(signinSilent).toHaveBeenCalledTimes(6);
  });
  it('oltre l’inattività massima il rifiuto chiude la sessione al primo tentativo', async () => {
    signinSilent.mockRejectedValue(refusal()); renewal.follow(user('primo', 300)); visibility(true); vi.setSystemTime(now + 7200000); visibility(false); await pass(0); expect(ended).toHaveBeenCalledOnce(); expect(signinSilent).toHaveBeenCalledOnce();
  });
});
describe('sospensione con un rinnovo già dovuto', () => {
  const offline = () => signinSilent.mockRejectedValue(new TypeError('rete')); const online = () => signinSilent.mockImplementation(() => Promise.resolve(user('ripreso', 300)));
  /** Il PC si ferma per 10 minuti: l'orologio avanza, i timer no. */
  const sleep = () => vi.setSystemTime(Date.now() + 600000);
  /** Due modi di accorgersi del ritorno: la scheda torna visibile, oppure scatta un timer in ritardo. */
  const wakes: [string, () => Promise<unknown>][] = [['la scheda torna visibile', () => { visibility(false); return pass(0); }], ['timer in ritardo, scheda sempre visibile', () => pass(5000)]];
  it.each(wakes)('rinnovo in corso, %s: ne attende l’esito senza una seconda richiesta', async (_name, wake) => {
    const answer = pending(); renewal.follow(user('primo', 300)); await pass(240000); sleep(); await wake(); expect(ended).not.toHaveBeenCalled(); await pass(10000); expect(signinSilent).toHaveBeenCalledOnce();
    answer.resolve(user('ripreso', 300)); await pass(0); expect(renewal.token()).toBe('access-ripreso'); expect(signinSilent).toHaveBeenCalledOnce(); expect(ended).not.toHaveBeenCalled();
  });
  it('la richiesta sospesa fallisce al ritorno, prima di ogni altro controllo: riprova dopo 5 secondi', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); await pass(240000); sleep(); answer.reject(new TypeError('rete')); await pass(4999); expect(ended).not.toHaveBeenCalled(); expect(signinSilent).toHaveBeenCalledOnce();
    await pass(1); expect(signinSilent).toHaveBeenCalledTimes(2); expect(renewal.token()).toBe('access-rinnovato-2'); expect(ended).not.toHaveBeenCalled();
  });
  it.each(wakes)('tentativi falliti, %s: riprova e riprende', async (_name, wake) => {
    offline(); renewal.follow(user('primo', 300)); await pass(250000); const before = signinSilent.mock.calls.length; sleep(); online(); await wake(); expect(signinSilent).toHaveBeenCalledTimes(before + 1); expect(renewal.token()).toBe('access-ripreso'); expect(ended).not.toHaveBeenCalled();
  });
  it('se continua a fallire finisce esattamente dopo 30 secondi', async () => {
    offline(); renewal.follow(user('primo', 300)); await pass(250000); const before = signinSilent.mock.calls.length; sleep(); visibility(false); await pass(29999); expect(ended).not.toHaveBeenCalled(); expect(signinSilent).toHaveBeenCalledTimes(before + 6);
    await pass(1); expect(ended).toHaveBeenCalledOnce(); await pass(600000); expect(signinSilent).toHaveBeenCalledTimes(before + 6);
  });
  it('se la richiesta sospesa non risponde mai finisce esattamente dopo 30 secondi', async () => {
    pending(); renewal.follow(user('primo', 300)); await pass(240000); sleep(); visibility(false); await pass(29999); expect(ended).not.toHaveBeenCalled(); await pass(1); expect(ended).toHaveBeenCalledOnce(); expect(signinSilent).toHaveBeenCalledOnce();
  });
  it('una seconda sospensione durante i 30 secondi ne concede altri 30', async () => {
    offline(); renewal.follow(user('primo', 300)); await pass(250000); sleep(); visibility(false); await pass(10000); sleep(); visibility(false); await pass(29999); expect(ended).not.toHaveBeenCalled(); await pass(1); expect(ended).toHaveBeenCalledOnce();
  });
  it('al ritorno il rifiuto resta definitivo', async () => {
    offline(); renewal.follow(user('primo', 300)); await pass(250000); const before = signinSilent.mock.calls.length; sleep(); signinSilent.mockRejectedValue(refusal()); visibility(false); await pass(0); expect(ended).toHaveBeenCalledOnce(); await pass(600000); expect(signinSilent).toHaveBeenCalledTimes(before + 1);
  });
  it('senza sospensione cambiare scheda non sposta la fine', async () => {
    offline(); renewal.follow(user('primo', 300)); await pass(290000); visibility(true); await pass(9000); visibility(false); await pass(999); expect(ended).not.toHaveBeenCalled(); await pass(1); expect(ended).toHaveBeenCalledOnce();
  });
  it('PC riattivato con la scheda ancora nascosta: riprova e riprende, anche la volta successiva', async () => {
    renewal.follow(user('primo', 300)); visibility(true);
    for (let times = 0; times < 2; times++) { offline(); await pass(250000); sleep(); online(); await pass(5000); expect(renewal.token()).toBe('access-ripreso'); expect(ended).not.toHaveBeenCalled(); }
  });
  it.each([[300, 360], [310, 360], [350, 420]])('scheda nascosta con i timer a un minuto e Keycloak spento, token da %i secondi: la sessione finisce dopo %i', async (seconds, end) => {
    const timer = globalThis.setTimeout; vi.spyOn(globalThis, 'setTimeout').mockImplementation(((run: () => void, ms = 0) => timer(run, Math.max(ms, 60000))) as typeof setTimeout);
    offline(); visibility(true); renewal.follow(user('primo', seconds)); await pass(end * 1000 - 1); expect(ended).not.toHaveBeenCalled(); await pass(1); expect(ended).toHaveBeenCalledOnce(); const tried = signinSilent.mock.calls.length; await pass(3600000); expect(signinSilent).toHaveBeenCalledTimes(tried); vi.mocked(globalThis.setTimeout).mockRestore();
  });
  it.each(wakes)('ultima fase, %s: alla durata massima nessuna tolleranza', async (_name, wake) => {
    signinSilent.mockImplementation(() => Promise.resolve(user('ultimo', 60))); renewal.follow(user('primo', 300)); await pass(250000); expect(phases).toEqual(['last']); sleep(); await wake(); expect(ended).toHaveBeenCalledOnce(); expect(signinSilent).toHaveBeenCalledOnce();
  });
  it('ultima fase con un controllo fallito: nessun altro tentativo e nessuna tolleranza', async () => {
    signinSilent.mockImplementationOnce(() => Promise.resolve(user('ultimo', 60))); renewal.follow(user('primo', 300)); await pass(240000); offline(); await pass(40000); expect(await renewal.renew()).toBe('unavailable'); await pass(19999); expect(ended).not.toHaveBeenCalled(); await pass(1); expect(ended).toHaveBeenCalledOnce(); expect(signinSilent).toHaveBeenCalledTimes(2);
  });
  it('chi attende il token al ritorno lo riceve se il rinnovo riesce, altrimenti no', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); await pass(240000); sleep(); const first = renewal.token(); expect(first).toBeInstanceOf(Promise); answer.resolve(user('ripreso', 300)); expect(await first).toBe('access-ripreso');
    offline(); await pass(240000); sleep(); const second = Promise.resolve(renewal.token()); await pass(30000); expect(await second).toBeUndefined(); expect(ended).toHaveBeenCalledOnce();
  });
});
describe('rinnovo che termina dopo la fine della sessione', () => {
  it('dopo stop il token arrivato tardi non torna in memoria', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); const result = renewal.renew(); renewal.stop(); answer.resolve(user('tardivo', 300)); expect(await result).toBe('ended');
    expect(removeUser).toHaveBeenCalledOnce(); expect(renewal.token()).toBeUndefined(); expect(ended).not.toHaveBeenCalled(); renewal.follow(user('altro', 300)); expect(renewal.token()).toBeUndefined();
  });
  it('dopo stop un errore tardivo non riavvia i tentativi', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); const result = renewal.renew(); renewal.stop(); answer.reject(new TypeError('rete')); expect(await result).toBe('ended'); await pass(600000); expect(signinSilent).toHaveBeenCalledOnce(); expect(ended).not.toHaveBeenCalled();
  });
});
describe('token per le richieste', () => {
  it('con il token valido risponde subito, anche durante un rinnovo', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); await pass(240000); expect(renewal.token()).toBe('access-primo'); answer.resolve(user('nuovo', 300)); await pass(0); expect(renewal.token()).toBe('access-nuovo');
  });
  it('con il token scaduto attende il rinnovo in corso e riceve quello nuovo', async () => {
    const answer = pending(); renewal.follow(user('primo', 300)); vi.setSystemTime(now + 300000); const token = renewal.token(); expect(token).toBeInstanceOf(Promise); expect(signinSilent).toHaveBeenCalledOnce(); answer.resolve(user('nuovo', 300)); expect(await token).toBe('access-nuovo');
  });
  it('se il rinnovo fallisce, chi attende non riceve alcun token', async () => {
    signinSilent.mockRejectedValue(new TypeError('rete')); renewal.follow(user('primo', 300)); vi.setSystemTime(now + 300000); const token = Promise.resolve(renewal.token()); await pass(30000); expect(await token).toBeUndefined(); expect(ended).toHaveBeenCalledOnce();
  });
  it('l’uscita libera chi attende senza token', async () => {
    pending(); renewal.follow(user('primo', 300)); vi.setSystemTime(now + 300000); const token = renewal.token(); renewal.stop(); expect(await token).toBeUndefined();
  });
});
describe('con il gestore della libreria', () => {
  it('una risposta lenta è abbandonata dopo 15 secondi, non dopo 5', async () => {
    const manager = createUserManager(); await manager.storeUser(user('primo', 300)); let aborted = false;
    vi.stubGlobal('fetch', vi.fn((url: string, options?: RequestInit) => url.endsWith('openid-configuration') ? Promise.resolve(new Response(JSON.stringify({ token_endpoint: 'http://localhost:8180/token' }), { headers: { 'Content-Type': 'application/json' } }))
      : new Promise((_resolve, reject) => options?.signal?.addEventListener('abort', () => { aborted = true; reject(new DOMException('annullata', 'AbortError')); }))));
    const real = new Renewal(manager, { ended, phase: () => undefined }); real.follow(user('primo', 300)); const result = real.renew(); await pass(14900); expect(aborted).toBe(false); await pass(200); expect(aborted).toBe(true); expect(await result).toBe('unavailable');
    real.stop(); vi.unstubAllGlobals();
  });
});
