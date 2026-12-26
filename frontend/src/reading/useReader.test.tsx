import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionContext, type Session } from '../auth/SessionContext';
import { ExpiryNotice } from '../components/ExpiryNotice';
import { fakeSession } from '../test/session';
import { useReader } from './useReader';
const read = vi.fn<() => Promise<number>>(); const finished = () => false;
let hidden = false;
function Page() {
  const reading = useReader({ read, periodic: true, finished });
  return <><p>valore {reading.data}</p><ExpiryNotice expired={reading.expired} /><label>Note<input defaultValue="" /></label></>;
}
const now = Date.parse('2026-12-22T10:00:00Z');
function start(value: Session) {
  return { value, ...render(<StrictMode><SessionContext.Provider value={value}><MemoryRouter initialEntries={['/qualita']}><Page /></MemoryRouter></SessionContext.Provider></StrictMode>) };
}
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
beforeEach(() => {
  vi.useFakeTimers({ now }); hidden = false; let value = 0; read.mockReset().mockImplementation(() => Promise.resolve(++value));
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
});
afterEach(() => vi.useRealTimers());
describe('lettura periodica e sessione nella pagina', () => {
  it('con StrictMode resta attiva una sola lettura e nessuna dopo lo smontaggio', async () => {
    const page = start(fakeSession()); await pass(0); const initial = read.mock.calls.length; expect(initial).toBe(2);
    await pass(5000); expect(read).toHaveBeenCalledTimes(initial + 1); await pass(5000); expect(read).toHaveBeenCalledTimes(initial + 2);
    page.unmount(); await pass(60000); expect(read).toHaveBeenCalledTimes(initial + 2); expect(vi.getTimerCount()).toBe(0);
  });
  it('prima della scadenza sospende, mostra l’avviso, conserva dati e modulo e non chiude la sessione', async () => {
    const { value } = start(fakeSession({ expiresAt: now / 1000 + 32, renewal: 'last' })); await pass(0);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'in corso' } });
    await pass(11999); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); await pass(1);
    expect(screen.getByRole('alert')).toHaveTextContent('Se stavi compilando un modulo, copia il testo: dopo l’accesso va ricompilato.');
    const calls = read.mock.calls.length; const shown = screen.getByText(/^valore \d+$/).textContent;
    await pass(120000); expect(read).toHaveBeenCalledTimes(calls); expect(screen.getByText(shown!)).toBeInTheDocument();
    expect(screen.getByLabelText('Note')).toHaveValue('in corso'); expect(value.expire).not.toHaveBeenCalled(); expect(value.login).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Accedi di nuovo' })); expect(value.login).toHaveBeenCalledExactlyOnceWith('/qualita');
  });
  it('scaduta mentre la scheda è nascosta: al ritorno avvisa senza leggere', async () => {
    const { value } = start(fakeSession({ expiresAt: now / 1000 + 60, renewal: 'last' })); await pass(0); const calls = read.mock.calls.length;
    hidden = true; act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    // Il PC sospeso ferma i timer ma non l'orologio.
    vi.setSystemTime(now + 3600000); hidden = false; act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(screen.getByRole('alert')).toHaveTextContent('Sessione scaduta'); await pass(60000);
    expect(read).toHaveBeenCalledTimes(calls); expect(value.expire).not.toHaveBeenCalled();
  });
  it('una nuova scadenza non ricrea il lettore; al ritorno da una scheda nascosta si legge dopo il rinnovo', async () => {
    const first = fakeSession({ expiresAt: now / 1000 + 60 }); const page = start(first); await pass(0); const calls = read.mock.calls.length;
    const renewed = (expiresAt: number) => page.rerender(<StrictMode><SessionContext.Provider value={{ ...first, user: fakeSession({ expiresAt }).user }}><MemoryRouter initialEntries={['/qualita']}><Page /></MemoryRouter></SessionContext.Provider></StrictMode>);
    renewed(now / 1000 + 120); await pass(4999); expect(read).toHaveBeenCalledTimes(calls); await pass(1); expect(read).toHaveBeenCalledTimes(calls + 1);
    hidden = true; act(() => { document.dispatchEvent(new Event('visibilitychange')); }); vi.setSystemTime(now + 900000); hidden = false; act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await pass(3000); expect(read).toHaveBeenCalledTimes(calls + 1); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); renewed(now / 1000 + 1200); await pass(0); expect(read).toHaveBeenCalledTimes(calls + 2);
  });
  it('una scadenza lontana oltre il limite dei timer non scatta subito', async () => {
    start(fakeSession({ expiresAt: 9999999999 })); await pass(5000); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
