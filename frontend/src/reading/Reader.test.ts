import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { Reader, reactionTo, type ReaderState } from './Reader';
type Data = { value: number; done?: boolean };
let hidden = false; let expired = false; let state: ReaderState<Data>; const readers: Reader<Data>[] = [];
const read = vi.fn<(signal: AbortSignal, current: Data | undefined) => Promise<Data>>();
function start(periodic = true, once?: boolean) {
  const reader = new Reader<Data>({ read, periodic, once, finished: data => !!data.done, expired: () => expired, changed: next => { state = next; } });
  readers.push(reader); reader.start(); return reader;
}
function visibility(value: boolean) { hidden = value; document.dispatchEvent(new Event('visibilitychange')); }
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const problem = (code: string, status = 404) => new ApiError('client', status, { code });
function deferred() {
  let resolve!: (data: Data) => void; let reject!: (error: unknown) => void;
  const promise = new Promise<Data>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject };
}
beforeEach(() => {
  vi.useFakeTimers(); hidden = false; expired = false; read.mockReset().mockResolvedValue({ value: 1 });
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
});
afterEach(() => { readers.splice(0).forEach(reader => reader.dispose()); vi.useRealTimers(); });

describe('lettura periodica: una riga della decisione 3 per caso', () => {
  it('conta i 5 secondi dalla fine della lettura precedente e ne tiene una alla volta', async () => {
    const slow = deferred(); read.mockReturnValueOnce(slow.promise); start();
    await pass(20000); expect(read).toHaveBeenCalledTimes(1);
    slow.resolve({ value: 1 }); await pass(4999); expect(read).toHaveBeenCalledTimes(1);
    await pass(1); expect(read).toHaveBeenCalledTimes(2);
  });
  it('con la scheda nascosta non legge; al ritorno legge subito e riprende', async () => {
    start(); await pass(0); visibility(true); await pass(60000); expect(read).toHaveBeenCalledTimes(1);
    visibility(false); await pass(0); expect(read).toHaveBeenCalledTimes(2);
    await pass(5000); expect(read).toHaveBeenCalledTimes(3);
  });
  it('nascosta durante una lettura: la conclude, non ne programma altre e al ritorno non la raddoppia', async () => {
    const slow = deferred(); read.mockReturnValueOnce(slow.promise); start(); visibility(true);
    slow.resolve({ value: 7 }); await pass(60000); expect(state.data).toEqual({ value: 7 }); expect(read).toHaveBeenCalledTimes(1);
    const second = deferred(); read.mockReturnValueOnce(second.promise); visibility(false); visibility(true); visibility(false);
    await pass(0); expect(read).toHaveBeenCalledTimes(2); second.resolve({ value: 8 });
  });
  it.each([['rete', new ApiError('network')], ['proxy', new ApiError('proxy', 502)], ['database', new ApiError('server', 503, { code: 'DATABASE_UNAVAILABLE' })],
    ['risposta non valida', new ApiError('invalid', 200)]])('dopo un errore temporaneo (%s) attende 10, 20, 30, 30 e torna a 5', async (_name, error) => {
      read.mockRejectedValue(error); start(); await pass(0);
      let calls = 1;
      for (const delay of [10000, 20000, 30000, 30000]) {
        await pass(delay - 1); expect(read).toHaveBeenCalledTimes(calls); await pass(1); expect(read).toHaveBeenCalledTimes(++calls);
      }
      read.mockResolvedValue({ value: 2 }); await pass(30000); expect(read).toHaveBeenCalledTimes(++calls);
      expect(state).toMatchObject({ data: { value: 2 }, error: undefined });
      await pass(5000); expect(read).toHaveBeenCalledTimes(++calls);
      read.mockRejectedValue(error); await pass(5000); calls++; await pass(10000); expect(read).toHaveBeenCalledTimes(calls + 1);
    });
  it.each([['401', new ApiError('unauthorized', 401)], ['403', new ApiError('forbidden', 403)], ['ID non valido', problem('VALIDATION_ERROR', 400)],
    ['commessa inesistente', problem('ORDER_NOT_FOUND')], ['pezzo inesistente', problem('PIECE_NOT_FOUND')], ['macchina inesistente', problem('MACHINE_NOT_FOUND')]])('si ferma per %s', async (_name, error) => {
      read.mockRejectedValue(error); start(); await pass(120000); visibility(true); visibility(false); await pass(120000);
      expect(read).toHaveBeenCalledTimes(1); expect(state.error).toBe(error);
    });
  it('si ferma quando non arriverà altro, anche dopo il ritorno sulla scheda', async () => {
    read.mockResolvedValue({ value: 1, done: true }); start(); await pass(60000); visibility(true); visibility(false); await pass(60000);
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('LOT_NOT_FOUND continua ogni 5 secondi finché il lotto si apre', async () => {
    read.mockRejectedValue(problem('LOT_NOT_FOUND')); start(); await pass(15000); expect(read).toHaveBeenCalledTimes(4);
    read.mockResolvedValue({ value: 3 }); await pass(5000); expect(state).toMatchObject({ data: { value: 3 }, error: undefined });
  });
  it('un codice inatteso non ferma la lettura', () => { expect(reactionTo(problem('ALTRO', 409))).toBe('retry'); expect(reactionTo(new Error('x'))).toBe('retry'); });
});
describe('Aggiorna, comandi e risposte superate', () => {
  it('Aggiorna annulla la lettura in corso, la cui risposta tardiva è ignorata', async () => {
    const old = deferred(); read.mockReturnValueOnce(old.promise); const reader = start();
    read.mockResolvedValue({ value: 2 }); reader.refresh(); await pass(0);
    expect(read.mock.calls[0][0].aborted).toBe(true); old.resolve({ value: 1 }); await pass(0); expect(state.data).toEqual({ value: 2 });
    await pass(5000); expect(read).toHaveBeenCalledTimes(3);
  });
  it('Aggiorna legge anche dopo uno stop e, se l’esito lo consente, la lettura riprende', async () => {
    read.mockRejectedValueOnce(new ApiError('forbidden', 403)); const reader = start(); await pass(60000);
    reader.refresh(); expect(state.loading).toBe(true); await pass(0); expect(state).toMatchObject({ data: { value: 1 }, error: undefined, loading: false });
    await pass(5000); expect(read).toHaveBeenCalledTimes(3);
  });
  it('una lettura partita prima di un comando non sovrascrive lo stato successivo', async () => {
    const reader = start(); await pass(0); const old = deferred(); read.mockReturnValueOnce(old.promise); await pass(5000);
    reader.hold(); reader.update(() => ({ value: 9 })); old.resolve({ value: 1 }); await pass(60000);
    expect(state.data).toEqual({ value: 9 }); expect(read).toHaveBeenCalledTimes(2);
    read.mockResolvedValue({ value: 10 }); reader.release(true); await pass(0); expect(state.data).toEqual({ value: 10 });
    await pass(5000); expect(read).toHaveBeenCalledTimes(4);
  });
  it('durante un comando non partono letture periodiche, Aggiorna o letture al ritorno sulla scheda', async () => {
    const reader = start(); await pass(0); reader.hold(); reader.refresh(); visibility(true); visibility(false); await pass(60000);
    expect(read).toHaveBeenCalledTimes(1); reader.release(false); await pass(4999); expect(read).toHaveBeenCalledTimes(1);
    await pass(1); expect(read).toHaveBeenCalledTimes(2);
  });
  it('gli aggiornamenti automatici non mostrano un caricamento', async () => {
    start(); await pass(0); const slow = deferred(); read.mockReturnValueOnce(slow.promise); await pass(5000);
    expect(read).toHaveBeenCalledTimes(2); expect(state.loading).toBe(false); slow.resolve({ value: 2 });
  });
  it('dopo lo smontaggio nessuna lettura resta attiva e la risposta tardiva è ignorata', async () => {
    const slow = deferred(); read.mockReturnValueOnce(slow.promise); const reader = start(); const before = state;
    reader.dispose(); slow.resolve({ value: 4 }); visibility(true); visibility(false); await pass(60000);
    expect(read).toHaveBeenCalledTimes(1); expect(state).toBe(before); expect(vi.getTimerCount()).toBe(0);
  });
  it('una pagina non periodica legge una volta sola, anche tornando sulla scheda', async () => {
    const reader = start(false); await pass(60000); visibility(true); visibility(false); await pass(60000); expect(read).toHaveBeenCalledTimes(1);
    reader.refresh(); await pass(60000); expect(read).toHaveBeenCalledTimes(2);
  });
});
describe('una sola lettura automatica', () => {
  const error = new ApiError('server', 503, { code: 'SPECIFICATION_UNAVAILABLE' });
  it('senza `once` una lettura non periodica fallita riparte al ritorno sulla scheda, come nel piano', async () => {
    read.mockRejectedValueOnce(error); start(false); await pass(60000); expect(read).toHaveBeenCalledTimes(1); visibility(true); visibility(false); await pass(0); expect(read).toHaveBeenCalledTimes(2); expect(state).toMatchObject({ data: { value: 1 }, error: undefined });
  });
  it('con `once`, riuscita o fallita, non si ripete né al ritorno né dopo un rinnovo; `refresh` sì', async () => {
    read.mockRejectedValue(error); const reader = start(false, true); await pass(60000); visibility(true); visibility(false); expired = true; visibility(true); visibility(false); expired = false; reader.resume(); await pass(60000); expect(read).toHaveBeenCalledTimes(1); expect(state).toMatchObject({ error, loading: false });
    read.mockResolvedValue({ value: 5 }); reader.refresh(); expect(state.loading).toBe(true); await pass(0); expect(state).toMatchObject({ data: { value: 5 }, error: undefined }); visibility(true); visibility(false); await pass(60000); expect(read).toHaveBeenCalledTimes(2);
  });
  it('con `once`, una prima lettura mai partita per scadenza parte dopo il rinnovo, anche se poi fallisce', async () => {
    read.mockRejectedValue(error); expired = true; const reader = start(false, true); visibility(true); visibility(false); await pass(60000); expect(read).not.toHaveBeenCalled(); expired = false; reader.resume(); reader.resume(); await pass(0); visibility(true); visibility(false); reader.resume(); await pass(0); expect(read).toHaveBeenCalledTimes(1);
  });
});
describe('scadenza del token', () => {
  it('sospende la lettura prima del 401 e conserva i dati', async () => {
    start(); await pass(0); expired = true; await pass(60000); visibility(true); visibility(false); await pass(60000);
    expect(read).toHaveBeenCalledTimes(1); expect(state).toMatchObject({ data: { value: 1 }, loading: false });
  });
  it('non avvia nemmeno la prima lettura con un token già scaduto', async () => {
    expired = true; start(); await pass(60000); expect(read).not.toHaveBeenCalled(); expect(state.loading).toBe(false);
  });
  it('dopo un comando non rilegge da sola; Aggiorna e una lettura chiesta dalla persona partono', async () => {
    const reader = start(); await pass(0); expired = true; reader.hold();
    await expect(reader.readDuringCommand(false)).rejects.toMatchObject({ kind: 'unauthorized' }); expect(read).toHaveBeenCalledTimes(1);
    await reader.readDuringCommand(true); expect(read).toHaveBeenCalledTimes(2);
    reader.release(true); await pass(60000); expect(read).toHaveBeenCalledTimes(2); reader.refresh(); await pass(0); expect(read).toHaveBeenCalledTimes(3);
  });
});
describe('ripresa dopo un rinnovo', () => {
  it('una lettura saltata per scadenza parte appena il token è rinnovato, una volta sola', async () => {
    const reader = start(); await pass(0); expired = true; await pass(5000); expect(read).toHaveBeenCalledTimes(1); expired = false; reader.resume(); await pass(0); expect(read).toHaveBeenCalledTimes(2);
    reader.resume(); await pass(4999); expect(read).toHaveBeenCalledTimes(2); await pass(1); expect(read).toHaveBeenCalledTimes(3);
  });
  it.each([true, false])('un rinnovo senza letture saltate non fa leggere (periodica: %s)', async periodic => {
    const reader = start(periodic); await pass(1000); reader.resume(); await pass(0); expect(read).toHaveBeenCalledTimes(1);
  });
  it('la rilettura dopo un comando, saltata per scadenza, si recupera anche se non è periodica', async () => {
    const reader = start(false); await pass(0); expired = true; reader.hold(); reader.release(true); await pass(60000); expect(read).toHaveBeenCalledTimes(1); expired = false; reader.resume(); await pass(0); expect(read).toHaveBeenCalledTimes(2);
  });
  it('durante un comando attende il rilascio; con la scheda nascosta attende il ritorno', async () => {
    const reader = start(); await pass(0); expired = true; await pass(5000); reader.hold(); expired = false; reader.resume(); await pass(0); expect(read).toHaveBeenCalledTimes(1); reader.release(false); await pass(0); expect(read).toHaveBeenCalledTimes(2);
    expired = true; await pass(5000); visibility(true); expired = false; reader.resume(); await pass(60000); expect(read).toHaveBeenCalledTimes(2); visibility(false); await pass(0); expect(read).toHaveBeenCalledTimes(3);
  });
});
