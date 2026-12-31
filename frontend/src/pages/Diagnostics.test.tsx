import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import { jsonResponse } from '../test/productionFixtures';
import { fakeSession } from '../test/session';
let transport: ReturnType<typeof vi.fn<typeof fetch>>;
const start = (value: Session = fakeSession({ roles: ['production'] })) => render(<SessionContext.Provider value={value}><MemoryRouter initialEntries={['/diagnostica']}><App /></MemoryRouter></SessionContext.Provider>);
const card = (title: string) => screen.getByRole('heading', { name: title }).closest('section')!;
const facts = (title: string) => within(card(title)).getAllByRole('definition').map(item => item.textContent);
const service = () => facts('Servizio Produzione'); const outcome = () => screen.getByRole('status');
const answers = (...list: (() => Promise<Response>)[]) => list.forEach(answer => transport.mockImplementationOnce(answer));
const reply = (status: number, body: unknown = {}) => () => Promise.resolve(jsonResponse(body, status)); const ok = reply(200, { service: 'production' });
beforeEach(() => { transport = vi.fn<typeof fetch>(); vi.stubGlobal('fetch', transport); });
afterEach(() => vi.unstubAllGlobals());
describe('diagnostica di Produzione', () => {
  it('mostra account, raggiungibilità, permesso e codice HTTP con una sola richiesta', async () => {
    answers(ok); start(fakeSession({ roles: ['production', 'quality'] })); expect(await screen.findByRole('heading', { name: 'Collegamento riuscito' })).toBeInTheDocument();
    expect(facts('Il tuo account')).toEqual(['Persona demo', 'Produzione, Qualità']); expect(service()).toEqual(['Raggiungibile', 'Autorizzato']); expect(outcome()).toHaveTextContent('HTTP 200 · {"service":"production"}');
    expect(screen.getByText(/L’esito riguarda solo Produzione, non gli altri servizi/)).toBeInTheDocument(); expect(transport.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual(['/api/production/diagnostics']);
  });
  const proxy = () => Promise.resolve(new Response('', { status: 502, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } }));
  it.each<[string, () => Promise<Response>, string[], string]>([
    ['permesso negato', reply(403), ['Raggiungibile', 'Negato'], 'HTTP 403'],
    ['sessione rifiutata', reply(401), ['Ha risposto con un errore', 'Non verificato'], 'HTTP 401'],
    ['richiesta rifiutata', reply(404), ['Ha risposto con un errore', 'Non verificato'], 'HTTP 404'],
    ['errore del servizio', reply(503), ['Ha risposto con un errore', 'Non verificato'], 'HTTP 503'],
    ['servizio spento', proxy, ['Non raggiungibile', 'Non verificato'], 'HTTP 502'],
    ['rete assente', () => Promise.reject(new TypeError('rete')), ['Nessuna risposta', 'Non verificato'], ''],
    ['altro contenuto', reply(200, { service: 'quality' }), ['Risposta inattesa', 'Non verificato'], 'HTTP 200'],
  ])('%s: dice solo ciò che la verifica ha accertato', async (_name, answer, expected, code) => {
    answers(answer); start(); expect(await screen.findByRole('heading', { name: 'Verifica non riuscita' })).toBeInTheDocument(); expect(service()).toEqual(expected);
    if (code) expect(within(outcome()).getByText(code)).toBeInTheDocument(); else expect(outcome()).not.toHaveTextContent('HTTP'); expect(screen.queryByText('Autorizzato')).not.toBeInTheDocument();
  });
  it('senza una sessione valida la richiesta non parte e nulla risulta verificato', async () => {
    start({ ...fakeSession({ roles: ['production'] }), token: () => undefined }); expect(await screen.findByRole('heading', { name: 'Verifica non riuscita' })).toBeInTheDocument(); expect(service()).toEqual(['Non verificato', 'Non verificato']); expect(transport).not.toHaveBeenCalled();
  });
  it('«Ripeti la verifica» invia una sola richiesta e intanto non mostra l’esito precedente', async () => {
    let answer: (response: Response) => void = () => undefined; answers(reply(503), () => new Promise<Response>(resolve => { answer = resolve; })); start(); await screen.findByText('HTTP 503'); const repeat = screen.getByRole('button', { name: 'Ripeti la verifica' });
    fireEvent.click(repeat); fireEvent.click(repeat); expect(repeat).toBeDisabled(); expect(outcome()).toHaveTextContent(/^Verifica in corso…$/); expect(service()).toEqual(['In verifica…', 'In verifica…']); expect(transport).toHaveBeenCalledTimes(2);
    answer(jsonResponse({ service: 'production' }, 200)); expect(await screen.findByRole('heading', { name: 'Collegamento riuscito' })).toBeInTheDocument(); expect(service()).toEqual(['Raggiungibile', 'Autorizzato']); expect(repeat).toBeEnabled(); expect(transport).toHaveBeenCalledTimes(2);
  });
});
