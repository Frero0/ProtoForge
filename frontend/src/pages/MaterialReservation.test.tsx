import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { User } from 'oidc-client-ts';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import { fakeToken } from '../test/session';
import { attempt, orderId, requestId, key, reservationContract, reservationDemo } from '../test/reservationFixtures';
import { jsonResponse, demo } from '../test/productionFixtures';
import { allowedReturnPath } from '../routing';
import { readLocal, storageKey } from '../reservations/workflow';
import { reservationPath } from '../components/ReservationSection';
let transport: ReturnType<typeof vi.fn<typeof fetch>>;
const path = reservationPath(orderId, requestId);
function session(status: Session['status'] = 'authenticated'): Session {
  return { status, user: status === 'authenticated' ? new User({ access_token: fakeToken(['production']), token_type: 'Bearer',
    profile: { sub: 'demo', name: 'Demo viewer', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } }) : null,
    message: '', token: () => 'test-only-token', login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined), expire: vi.fn().mockResolvedValue(undefined), renewal: 'regular', renew: vi.fn() };
}
function start(route = path, value = session()) {
  return { value, ...render(<StrictMode><SessionContext.Provider value={value}><MemoryRouter initialEntries={[route]}><App /></MemoryRouter></SessionContext.Provider></StrictMode>) };
}
const cells = (name: string) => within(screen.getByRole('table', { name })).getAllByRole('row').map(row => [...row.children].map(cell => cell.textContent));
const ready = (name = 'Riserva confermata') => screen.findByRole('heading', { name });
beforeEach(() => {
  localStorage.clear(); transport = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(jsonResponse(attempt())));
  vi.stubGlobal('fetch', transport);
});
afterEach(() => vi.unstubAllGlobals());
describe('route e recupero nel browser simulato', () => {
  it('link di ritorno, fabbisogno esatto e nessuna mutazione al mount', async () => {
    start(); await ready(); expect(screen.getByRole('link', { name: 'Torna alla commessa' })).toHaveAttribute('href', `/commesse/${orderId}`);
    expect(screen.getByRole('link', { name: 'Collegamento a questo tentativo' })).toHaveAttribute('href', path);
    expect(screen.getByText('Totale richiesto')).toBeInTheDocument(); expect(screen.getAllByText('20,000 PCE')).not.toHaveLength(0);
    expect(transport.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Riconcilia tentativo' })).not.toBeInTheDocument();
  });
  it.each([`/commesse/bad/riserve/${requestId}`, `/commesse/${orderId}/riserve/bad`, `${path}\n`])('ID malformato senza login o API: %s', route => {
    const { value } = start(route, session('anonymous'));
    expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument();
    expect(value.login).not.toHaveBeenCalled(); expect(transport).not.toHaveBeenCalled();
  });
  it('ritorno dopo login sulla route esatta', async () => {
    const { value } = start(path, session('anonymous'));
    await waitFor(() => expect(value.login).toHaveBeenCalledWith(path)); expect(allowedReturnPath(path)).toBe(path);
  });
  it.each([path + '?a=1', path + '#x', path + '/extra', path.replace('/riserve/', '/%72iserve/'), 'https://external.invalid' + path,
    path.replace(requestId, '%39' + requestId.slice(1)), path.replace('/riserve/', '\\riserve/')])('allowlist rifiuta %s', route => {
    expect(allowedReturnPath(route)).toBe('/');
  });
  it.each([['productionPending', 'Riserva non confermata: decisione in attesa'], ['productionUnknown', 'Riserva non confermata: esito incerto'],
    ['productionRejected', 'Richiesta rifiutata'], ['productionReleasePending', 'Rilascio non confermato'], ['productionReleased', 'Riserva rilasciata']])(
    'rende %s senza falsa conferma', async (name, title) => {
      transport.mockImplementation(() => Promise.resolve(jsonResponse(attempt(name)))); start(); await ready(title);
      expect(screen.queryByRole('heading', { name: 'Riserva confermata' })).not.toBeInTheDocument();
    });
  it('UNKNOWN si rilegge senza reconcile automatico e si recupera con lo stesso ID', async () => {
    const confirmed = attempt(); confirmed.localVersion = 3;
    transport.mockImplementation((_url, options) => Promise.resolve(jsonResponse(options?.method === 'POST' ? confirmed : attempt('productionUnknown'))));
    start(); await ready('Riserva non confermata: esito incerto'); fireEvent.click(screen.getByRole('button', { name: 'Rileggi tentativo' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Rileggi tentativo' })).toBeEnabled());
    expect(transport.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Riconcilia tentativo' })); await ready();
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
    expect(transport.mock.calls.at(-1)?.[0]).toBe(`http://localhost:5173/api/production/work-orders/${orderId}/material-reservations/${requestId}/reconcile`);
  });
  it('rilascio: annullamento senza PUT, focus, conferma e doppio clic con un solo PUT', async () => {
    transport.mockImplementation((_url, options) => Promise.resolve(jsonResponse(options?.method === 'PUT' ? attempt('productionReleased') : attempt())));
    start(); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Rilascia riserva' }));
    expect(screen.getByRole('button', { name: 'Annulla' })).toHaveFocus(); fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(screen.getByRole('button', { name: 'Rilascia riserva' })).toHaveFocus(); expect(transport.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Rilascia riserva' })); const confirm = screen.getByRole('button', { name: 'Conferma rilascio totale' });
    fireEvent.click(confirm); fireEvent.click(confirm); await ready('Riserva rilasciata');
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'PUT')).toHaveLength(1);
  });
  it('il comando di rilascio 502 è incerto e non lascia una conferma corrente', async () => {
    transport.mockImplementation((_url, options) => Promise.resolve(options?.method === 'PUT' ? jsonResponse({}, 502) : jsonResponse(attempt())));
    start(); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Rilascia riserva' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma rilascio totale' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esito incerto');
    expect(screen.queryByRole('heading', { name: 'Riserva confermata' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ultima osservazione: riserva confermata' })).toBeInTheDocument();
  });
  it('409 senza decision seguito da F5 e ritorno al dettaglio non associa o rende incerta la chiave libera', async () => {
    const problem = reservationDemo.examples.productionLocalActiveConflictProblem as { blockingRequestId: string };
    const blocked = attempt(); blocked.requestId = problem.blockingRequestId; blocked.lastObserved!.requestId = blocked.requestId;
    transport.mockImplementation((url, options) => Promise.resolve(options?.method === 'POST'
      ? jsonResponse(problem, 409, 'application/problem+json') : String(url).includes('material-reservations') ? jsonResponse(blocked) : jsonResponse(demo.examples.createdResponse)));
    const opened = start(`/commesse/${orderId}`); const button = await screen.findByRole('button', { name: 'Richiedi materiali' });
    fireEvent.click(button); fireEvent.click(button); await ready();
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
    const stored = readLocal(orderId, localStorage); expect(stored.command?.state).toBe('available'); expect(stored.command?.requestId).toBeUndefined();
    opened.unmount(); start(reservationPath(orderId, blocked.requestId)); await ready();
    fireEvent.click(screen.getByRole('link', { name: 'Torna alla commessa' })); await screen.findByRole('button', { name: 'Richiedi materiali' });
    expect(screen.queryByText(/Esito incerto del precedente/)).not.toBeInTheDocument();
    expect(readLocal(orderId, localStorage).command).toEqual(stored.command);
  });
  it.each([[401, 'Sessione terminata'], [403, 'Accesso negato'], [400, 'Richiesta non valida'], [415, 'Formato della richiesta non supportato'],
    [422, 'Il fabbisogno non è definito'], [404, 'Tentativo non trovato']])('messaggio distinto %s', async (status, text) => {
      const codes: Record<number, string> = { 400: 'VALIDATION_ERROR', 415: 'UNSUPPORTED_MEDIA_TYPE', 422: 'DEMAND_NOT_DEFINED', 404: 'REQUEST_NOT_FOUND' };
      transport.mockImplementation(() => Promise.resolve(jsonResponse({ type: 'about:blank', title: 'Errore', status, code: codes[status] }, Number(status), 'application/problem+json')));
      const { value } = start(); expect(await screen.findByRole('alert')).toHaveTextContent(String(text));
      expect(value.login).not.toHaveBeenCalled(); expect(value.expire).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
    });
  it('risposta vecchia dopo cambio route non sovrascrive il nuovo tentativo', async () => {
    let done!: (value: Response) => void; transport.mockImplementation(() => new Promise(resolve => { done = resolve; }));
    const opened = start(); await waitFor(() => expect(transport).toHaveBeenCalled()); opened.unmount();
    transport.mockImplementation(() => Promise.resolve(jsonResponse(attempt('productionReleased')))); start(); await ready('Riserva rilasciata');
    await act(async () => { done(jsonResponse(attempt())); }); expect(screen.queryByRole('heading', { name: 'Riserva confermata' })).not.toBeInTheDocument();
  });
  it.each([['DEMAND_OUT_OF_RANGE', 422, 'Il fabbisogno supera i limiti'], ['ORDER_NOT_FOUND', 404, 'Commessa non trovata']])(
    'messaggio distinto per %s', async (code, status, message) => {
      transport.mockImplementation(() => Promise.resolve(jsonResponse({ type: 'about:blank', title: 'Errore', code, status }, Number(status), 'application/problem+json')));
      start(); expect(await screen.findByRole('alert')).toHaveTextContent(String(message));
    });
  it('rifiuto visibile con richiesto e disponibile storici e senza nuovo invio', async () => {
    transport.mockImplementation(() => Promise.resolve(jsonResponse(attempt('productionRejected')))); start(); await ready('Richiesta rifiutata');
    expect(cells('Scorte insufficienti')).toEqual([['Materiale', 'Richiesto', 'Disponibile'], ['MAT-DEMO-AL', '20,000 PCE', '10,000 PCE']]);
    expect(cells('Fabbisogno salvato')).toEqual([['Materiale', 'Per manufatto', 'Totale richiesto'],
      ['MAT-DEMO-AL', '1,000 PCE', '20,000 PCE'], ['MAT-DEMO-AUX', '0,125 KG', '2,500 KG']]);
    expect(screen.getByText(/non giacenza attuale/)).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Nuovo tentativo' })).toBeEnabled();
    expect(transport.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);
  });
  it.each([
    [1200, ['1.000', '1200.000'], ['0.125', '150.000'], ['1,000 PCE', '1.200,000 PCE'], ['0,125 KG', '150,000 KG'], '1.200'],
    [1234567, ['1.000', '1234567.000'], ['0.125', '154320.875'], ['1,000 PCE', '1.234.567,000 PCE'], ['0,125 KG', '154.320,875 KG'], '1.234.567'],
    // Oltre la precisione di un numero JavaScript.
    [1, ['999999999999999.000', '999999999999999.000'], ['999999999999999.123', '999999999999999.123'],
      ['999.999.999.999.999,000 PCE', '999.999.999.999.999,000 PCE'], ['999.999.999.999.999,123 KG', '999.999.999.999.999,123 KG'], '1'],
  ])('quantità in notazione italiana senza arrotondamenti, commessa da %i', async (count, al, aux, alShown, auxShown, countShown) => {
    const data = attempt(); const unit = (materialCode: string, quantity: string) => ({ materialCode, quantity, unit: materialCode === 'MAT-DEMO-AL' ? 'PCE' as const : 'KG' as const });
    data.demand.orderQuantity = count;
    data.demand.perPiece = [unit('MAT-DEMO-AL', al[0]), unit('MAT-DEMO-AUX', aux[0])];
    data.demand.lines = [unit('MAT-DEMO-AL', al[1]), unit('MAT-DEMO-AUX', aux[1])];
    data.lastObserved!.lines = data.demand.lines;
    transport.mockImplementation(() => Promise.resolve(jsonResponse(data))); start(); await ready();
    expect(cells('Fabbisogno salvato').slice(1)).toEqual([['MAT-DEMO-AL', ...alShown], ['MAT-DEMO-AUX', ...auxShown]]);
    expect(screen.getByText('Quantità commessa').nextElementSibling).toHaveTextContent(new RegExp(`^${countShown.replaceAll('.', '\\.')}$`));
  });
  it('la chiave incerta nota sopravvive al reload senza POST e il terminale associato la chiude', async () => {
    localStorage.setItem(storageKey(orderId), JSON.stringify({ command: { key, state: 'bound', requestId }, lastRequestId: requestId }));
    transport.mockImplementation(() => Promise.resolve(jsonResponse(attempt('productionReleased')))); start(); await ready('Riserva rilasciata');
    expect(readLocal(orderId, localStorage).command).toBeUndefined(); expect(transport.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);
  });
  it.each([401, 403])('dopo un invio incerto il %i non elimina l’avviso, neppure dopo F5', async status => {
    transport.mockImplementation((_url, options) => options?.method === 'POST' ? Promise.reject(new TypeError('rete'))
      : Promise.resolve(jsonResponse(demo.examples.createdResponse)));
    const opened = start(`/commesse/${orderId}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Richiedi materiali' }));
    await screen.findByText(/Esito incerto del precedente invio/);
    const savedKey = readLocal(orderId, localStorage).command!.key;
    transport.mockImplementation((_url, options) => Promise.resolve(options?.method === 'POST'
      ? jsonResponse({}, status) : jsonResponse(demo.examples.createdResponse)));
    fireEvent.click(screen.getByRole('button', { name: 'Richiedi materiali' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(status === 401 ? 'Sessione terminata' : 'Accesso negato'));
    expect(readLocal(orderId, localStorage).command).toEqual({ key: savedKey, state: 'uncertain' });
    expect(screen.getByText(/Esito incerto del precedente invio/)).toBeInTheDocument();
    opened.unmount(); start(`/commesse/${orderId}`); await screen.findByRole('button', { name: 'Richiedi materiali' });
    expect(screen.getByText(/Esito incerto del precedente invio/)).toBeInTheDocument();
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(2);
  });
  it.each(['record non valido', 'lettura non disponibile', 'scrittura non disponibile'])(
    'con memoria locale: %s mostra GET e consente recupero/rilascio da URL, ma blocca nuove richieste', async mode => {
      if (mode === 'record non valido') localStorage.setItem(storageKey(orderId), '{bad');
      const method = mode === 'scrittura non disponibile' ? 'setItem' : 'getItem';
      const storageFailure = mode === 'record non valido' ? undefined : vi.spyOn(Storage.prototype, method)
        .mockImplementation(() => { throw new Error('storage'); });
      try {
        let current = attempt('productionUnknown');
        transport.mockImplementation((_url, options) => {
          if (options?.method === 'POST') { current = attempt(); current.localVersion = 3; }
          if (options?.method === 'PUT') { current = attempt('productionReleased'); current.localVersion = 5; }
          return Promise.resolve(jsonResponse(current));
        });
        start(); await ready('Riserva non confermata: esito incerto');
        expect(screen.getByRole('alert')).toHaveTextContent('Memoria locale');
        expect(screen.getByText('Totale richiesto')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Rileggi tentativo' }));
        await waitFor(() => expect(screen.getByRole('button', { name: 'Rileggi tentativo' })).toBeEnabled());
        fireEvent.click(screen.getByRole('button', { name: 'Riconcilia tentativo' })); await ready();
        fireEvent.click(screen.getByRole('button', { name: 'Rilascia riserva' }));
        fireEvent.click(screen.getByRole('button', { name: 'Conferma rilascio totale' })); await ready('Riserva rilasciata');
        expect(screen.getByRole('alert')).toHaveTextContent('Memoria locale');
        expect(screen.getByRole('button', { name: 'Nuovo tentativo' })).toBeDisabled();
        expect(transport.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
        for (const [url, options] of transport.mock.calls) {
          expect(String(url)).toContain(`/work-orders/${orderId}/material-reservations/${requestId}`);
          if (options?.method === 'POST') expect(String(url)).toMatch(/\/reconcile$/);
          if (options?.method === 'PUT') expect(String(url)).toMatch(/\/release$/);
        }
        if (mode === 'record non valido') expect(localStorage.getItem(storageKey(orderId))).toBe('{bad');
      } finally { storageFailure?.mockRestore(); }
    });
  it('un vecchio link non sostituisce il tentativo noto legato al comando salvato', async () => {
    const boundId = '00000000-0000-0000-0000-000000000001';
    localStorage.setItem(storageKey(orderId), JSON.stringify({ command: { key, state: 'bound', requestId: boundId }, lastRequestId: requestId }));
    transport.mockImplementation(url => Promise.resolve(String(url).includes('material-reservations')
      ? jsonResponse(attempt('productionReleased')) : jsonResponse(demo.examples.createdResponse)));
    const detail = start(`/commesse/${orderId}`);
    expect(await screen.findByRole('link', { name: 'Apri il tentativo noto' })).toHaveAttribute('href', reservationPath(orderId, boundId));
    detail.unmount(); start(); await ready('Riserva rilasciata');
    expect(readLocal(orderId, localStorage).lastRequestId).toBe(boundId);
    fireEvent.click(screen.getByRole('link', { name: 'Torna alla commessa' }));
    expect(await screen.findByRole('link', { name: 'Apri il tentativo noto' })).toHaveAttribute('href', reservationPath(orderId, boundId));
    expect(readLocal(orderId, localStorage).command).toEqual({ key, state: 'bound', requestId: boundId });
  });
});
describe('riserva usata dalle lavorazioni', () => {
  const inUse = reservationContract.paths['/api/production/work-orders/{orderId}/material-reservations/{requestId}/release']
    .put.responses['409'].content['application/problem+json'].examples.reservationInUse.value;
  const release = async (problem: unknown) => {
    transport.mockImplementation((_url, options) => Promise.resolve(options?.method === 'PUT' ? jsonResponse(problem, 409, 'application/problem+json') : jsonResponse(attempt())));
    start(); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Rilascia riserva' })); fireEvent.click(screen.getByRole('button', { name: 'Conferma rilascio totale' }));
    return screen.findByRole('alert');
  };
  it('è un rifiuto certo: la riserva resta confermata, con il collegamento alle lavorazioni e senza invito a riprovare', async () => {
    const alert = await release(inUse); await waitFor(() => expect(screen.getByRole('button', { name: 'Rilascia riserva' })).toBeEnabled());
    expect(alert).toHaveTextContent('La riserva è usata dalle lavorazioni e resta confermata. Il rilascio non è stato eseguito.'); expect(alert).not.toHaveTextContent(/incerto|riprova|ripet/i);
    expect(screen.getByRole('link', { name: 'Apri le lavorazioni' })).toHaveAttribute('href', `/commesse/${orderId}/lavorazioni`);
    expect(screen.getByRole('heading', { name: 'Riserva confermata' })).toBeInTheDocument(); expect(screen.queryByText(/non è confermato/)).not.toBeInTheDocument();
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'PUT')).toHaveLength(1);
  });
  it.each(['requestId', 'stateUrl'])('senza %s non rispetta il contratto e resta incerto', async field => {
    expect(await release({ ...inUse, [field]: undefined })).toHaveTextContent('Esito incerto');
  });
});
