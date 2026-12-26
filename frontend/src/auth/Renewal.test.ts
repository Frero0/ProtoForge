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
