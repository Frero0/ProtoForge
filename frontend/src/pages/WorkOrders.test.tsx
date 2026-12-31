import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from 'oidc-client-ts';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import { fakeToken } from '../test/session';
import { demo, jsonResponse, problemResponse } from '../test/productionFixtures';
import { fieldLabels, orderFields } from '../workOrders/model';
import { readableInstant } from '../workOrders/presentation';
const order = demo.examples.createdResponse;
let transport: ReturnType<typeof vi.fn<typeof fetch>>;
function session(status: Session['status'] = 'authenticated', state?: unknown): Session {
  return { status, user: status === 'authenticated' ? new User({ access_token: fakeToken(['production']), token_type: 'Bearer', userState: state,
    profile: { sub: 'demo', name: 'Demo viewer', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } }) : null,
    message: '', token: () => 'test-only-token', login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined), expire: vi.fn().mockResolvedValue(undefined), renewal: 'regular', renew: vi.fn() };
}
function start(path: string, value = session()) {
  return { value, ...render(<StrictMode><SessionContext.Provider value={value}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></SessionContext.Provider></StrictMode>) };
}
function fillForm() {
  for (const field of orderFields) fireEvent.change(screen.getByLabelText(fieldLabels[field]), { target: { value: String(demo.examples.create[field]) } });
}
function submit() { fireEvent.submit(screen.getByRole('button', { name: 'Crea commessa' }).closest('form')!); }
const detailReady = () => screen.findByRole('heading', { name: 'Specifica salvata' });
beforeEach(() => {
  transport = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(jsonResponse(order)));
  vi.stubGlobal('fetch', transport);
});
afterEach(() => vi.unstubAllGlobals());

describe('ricerca e modulo controllato', () => {
  it('parte senza dati precaricati o richieste e offre il link alla creazione anche al viewer', () => {
    start('/commesse');
    expect(screen.getByRole('link', { name: 'Nuova commessa' })).toHaveAttribute('href', '/commesse/nuova');
    expect(screen.getByLabelText('ID commessa')).toHaveValue(''); expect(transport).not.toHaveBeenCalled();
  });
  it('blocca la ricerca con UUID malformato, mette il focus sul campo e non chiama API', () => {
    start('/commesse'); fireEvent.change(screen.getByLabelText('ID commessa'), { target: { value: 'non-uuid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cerca per ID' }));
    expect(screen.getByRole('alert')).toHaveTextContent('ID non valido');
    expect(screen.getByLabelText('ID commessa')).toHaveFocus(); expect(transport).not.toHaveBeenCalled();
  });
  it('cerca un UUID valido e apre il dettaglio corretto', async () => {
    start('/commesse'); fireEvent.change(screen.getByLabelText('ID commessa'), { target: { value: order.id } });
    fireEvent.click(screen.getByRole('button', { name: 'Cerca per ID' })); await detailReady();
    expect(screen.getByRole('heading', { name: `Dettaglio commessa ${order.code}` })).toBeInTheDocument();
    expect(transport).toHaveBeenLastCalledWith(`http://localhost:5173/api/production/work-orders/${order.id}`, expect.objectContaining({ method: 'GET' }));
  });
  it('mostra tutti i campi vuoti, con aiuti e senza imporre i placeholder come valori', () => {
    start('/commesse/nuova');
    for (const field of orderFields) {
      const input = screen.getByLabelText(fieldLabels[field]); expect(input).toHaveValue('');
      expect(input).toBeRequired(); expect(input).toHaveAttribute('aria-describedby', `${field}-help`);
    }
    expect(transport).not.toHaveBeenCalled();
  });
  it('riunisce i cinque campi in due gruppi, nello stesso ordine del modulo', () => {
    start('/commesse/nuova');
    const fields = (name: string) => within(screen.getByRole('group', { name })).getAllByRole('textbox').map(input => input.id);
    expect(fields('Dati della commessa')).toEqual(['code', 'quantity']);
    expect(fields('Riferimenti tecnici e commerciali')).toEqual(['specificationId', 'specificationRevision', 'quoteId']);
    expect(screen.getAllByRole('textbox').map(input => input.id)).toEqual(orderFields);
  });
  it('associa gli errori ai campi, mette il focus sul primo e non invia dati non validi', () => {
    start('/commesse/nuova'); submit();
    expect(screen.getAllByText('Campo obbligatorio.')).toHaveLength(5);
    for (const field of orderFields) {
      expect(screen.getByLabelText(fieldLabels[field])).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByLabelText(fieldLabels[field])).toHaveAttribute('aria-describedby', `${field}-help ${field}-error`);
    }
    expect(screen.getByLabelText('Codice commessa')).toHaveFocus(); expect(transport).not.toHaveBeenCalled();
  });
  it('conserva il codice errato esattamente come inserito, senza convertirlo in maiuscolo', () => {
    start('/commesse/nuova'); fillForm();
    fireEvent.change(screen.getByLabelText('Codice commessa'), { target: { value: ' pf-026 ' } }); submit();
    expect(screen.getByLabelText('Codice commessa')).toHaveValue(' pf-026 ');
    expect(screen.getByLabelText('Codice commessa')).toHaveFocus(); expect(transport).not.toHaveBeenCalled();
  });
  it('due invii concorrenti generano un solo POST; nessuna conferma prima del 201', async () => {
    let complete!: (response: Response) => void;
    const pending = new Promise<Response>(resolve => { complete = resolve; });
    transport.mockImplementation((_url, options) => options?.method === 'POST' ? pending : Promise.resolve(jsonResponse(order)));
    start('/commesse/nuova'); fillForm(); const form = screen.getByRole('button', { name: 'Crea commessa' }).closest('form')!;
    fireEvent.submit(form); fireEvent.submit(form);
    expect(transport).toHaveBeenCalledOnce(); expect(screen.getByRole('button', { name: 'Invio in corso…' })).toBeDisabled();
    for (const field of orderFields) expect(screen.getByLabelText(fieldLabels[field])).toBeDisabled();
    expect(screen.queryByRole('heading', { name: 'Commessa salvata' })).not.toBeInTheDocument();
    await act(async () => { complete(jsonResponse(order, 201)); }); await detailReady();
    expect(screen.getByRole('heading', { name: 'Commessa salvata' })).toBeInTheDocument();
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
    const post = transport.mock.calls.find(([, options]) => options?.method === 'POST')!;
    expect(JSON.parse(post[1]!.body as string)).toEqual(demo.examples.create);
    expect(screen.getByRole('link', { name: 'Cerca un’altra commessa' })).toHaveAttribute('href', '/commesse');
  });
  it.each([[400, 'Richiesta non valida.'], [409, 'Codice già presente'], [415, 'Il servizio non ha accettato il formato'],
    [422, 'Prerequisiti non utilizzabili'], [403, 'Accesso negato']])('mostra il POST %i senza perdere i valori o inventare errori di campo', async (status, message) => {
    transport.mockImplementation(() => Promise.resolve(problemResponse(Number(status))));
    const { value } = start('/commesse/nuova'); fillForm(); submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(String(message));
    expect(screen.getByRole('alert')).toHaveTextContent(`HTTP ${status}`);
    expect(screen.getByLabelText('Codice commessa')).toHaveValue(demo.examples.create.code);
    expect(screen.getByLabelText('Codice commessa')).toHaveAttribute('aria-invalid', 'false');
    expect(transport).toHaveBeenCalledOnce(); expect(value.expire).not.toHaveBeenCalled(); expect(value.login).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Esci' })).toBeInTheDocument();
  });
  it('401 termina la sessione una volta, senza login o reinvio automatici', async () => {
    transport.mockImplementation(() => Promise.resolve(problemResponse(401)));
    const { value } = start('/commesse/nuova'); fillForm(); submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Sessione terminata');
    expect(value.expire).toHaveBeenCalledOnce(); expect(value.login).not.toHaveBeenCalled(); expect(transport).toHaveBeenCalledOnce();
  });
  it('rete interrotta dopo POST spiega esito incerto, 409 e limite del recupero senza reinviare', async () => {
    transport.mockRejectedValue(new Error('dettagli tecnici da non mostrare'));
    start('/commesse/nuova'); fillForm(); submit();
    const failure = await screen.findByRole('alert');
    expect(failure).toHaveTextContent('Esito non confermato'); expect(failure).toHaveTextContent('409');
    expect(failure).toHaveTextContent('Senza l’ID restituito'); expect(failure).not.toHaveTextContent('HTTP');
    expect(screen.queryByText(/dettagli tecnici/)).not.toBeInTheDocument(); expect(transport).toHaveBeenCalledOnce();
    expect(screen.queryByRole('heading', { name: 'Commessa salvata' })).not.toBeInTheDocument();
  });
  it.each(['status', 'body', 'json'])('non conferma una risposta POST inattesa (%s)', async kind => {
    transport.mockImplementation(() => Promise.resolve(kind === 'json' ? new Response('riservato', { status: 201 })
      : jsonResponse(kind === 'body' ? {} : order, kind === 'status' ? 200 : 201)));
    start('/commesse/nuova'); fillForm(); submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Esito non confermato');
    expect(screen.queryByRole('heading', { name: 'Commessa salvata' })).not.toBeInTheDocument();
    expect(screen.queryByText('riservato')).not.toBeInTheDocument(); expect(transport).toHaveBeenCalledOnce();
  });
});

describe('dettaglio e recupero', () => {
  it('mostra caricamento e poi tutti i campi, con stati e data leggibili, UTC esplicito e operazioni ordinate', async () => {
    const unsorted = structuredClone(order); unsorted.specification.operations.reverse();
    transport.mockImplementation(() => Promise.resolve(jsonResponse(unsorted)));
    start(`/commesse/${order.id}`); expect(screen.getByRole('status')).toHaveTextContent('Caricamento'); await detailReady();
    for (const value of [order.id, order.code, 'Creata', order.specification.id, order.specification.title,
      order.specification.materialCode, order.specification.tolerances, order.quote.id, 'Accettato']) expect(screen.getByText(value)).toBeInTheDocument();
    expect(screen.getByText(readableInstant(order.createdAt))).toHaveAttribute('datetime', order.createdAt);
    expect(readableInstant('2026-12-31T23:30:15.123Z')).toBe('31 dicembre 2026, 23:30 UTC');
    expect(screen.queryByText(/HTTP|CREATED|ACCEPTED/)).not.toBeInTheDocument();
    const ordered = [...order.specification.operations].sort((a, b) => a.sequence - b.sequence);
    const items = within(screen.getByRole('main')).getAllByRole('listitem'); expect(items).toHaveLength(ordered.length);
    ordered.forEach((op, index) => {
      expect(items[index]).toHaveAttribute('value', String(op.sequence));
      expect(within(items[index]).getByText(op.code)).toBeInTheDocument(); expect(within(items[index]).getByText(op.description)).toBeInTheDocument();
    });
    expect(screen.getByText('Quantità preventivo').nextElementSibling).toHaveTextContent(String(order.quote.quantity));
    expect(screen.getByText('Revisione').nextElementSibling).toHaveTextContent(String(order.specification.revision));
  });
  it('un nuovo montaggio del link diretto rilegge l’ID invece di usare una fixture nella UI', async () => {
    const first = start(`/commesse/${order.id}`); await detailReady(); first.unmount();
    transport.mockClear(); start(`/commesse/${order.id}`); await detailReady();
    expect(transport).toHaveBeenLastCalledWith(`http://localhost:5173/api/production/work-orders/${order.id}`, expect.objectContaining({ method: 'GET' }));
  });
  it.each(['anonymous', 'loading', 'ended'] as const)('un URL con ID malformato mostra l’errore prima del login in stato %s', status => {
    const { value } = start('/commesse/uuid-malformato', session(status));
    expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Torna alla ricerca' })).toHaveAttribute('href', '/commesse');
    expect(value.login).not.toHaveBeenCalled(); expect(value.expire).not.toHaveBeenCalled();
    expect(transport).not.toHaveBeenCalled();
  });
  it('un ID malformato da URL mostra l’errore senza fare GET', () => {
    start('/commesse/uuid-malformato');
    expect(screen.getByRole('heading', { name: 'ID non valido' })).toBeInTheDocument(); expect(transport).not.toHaveBeenCalled();
  });
  it.each([[404, 'Commessa non trovata'], [403, 'Accesso negato'], [502, 'Produzione non è raggiungibile'], [503, 'Database non disponibile']])(
    'gestisce GET %i con pagina e navigazione utilizzabili', async (status, message) => {
      transport.mockImplementation(() => Promise.resolve(problemResponse(Number(status))));
      const { value } = start(`/commesse/${order.id}`);
      expect(await screen.findByRole('alert')).toHaveTextContent(String(message));
      expect(screen.getByRole('alert')).toHaveTextContent(`HTTP ${status}`);
      expect(screen.getByRole('button', { name: 'Rileggi commessa' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Nuova commessa' })).toBeInTheDocument();
      expect(value.expire).not.toHaveBeenCalled(); expect(value.login).not.toHaveBeenCalled();
    });
  it('rilegge dopo il ripristino senza lasciare visibili dati precedenti durante l’attesa', async () => {
    transport.mockImplementation(() => Promise.resolve(problemResponse(503)));
    start(`/commesse/${order.id}`); await screen.findByRole('alert');
    transport.mockImplementation(() => Promise.resolve(jsonResponse(order)));
    fireEvent.click(screen.getByRole('button', { name: 'Rileggi commessa' })); await detailReady();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(); expect(screen.getByText(order.code)).toBeInTheDocument();
  });
  it('una risposta non conforme mostra un errore, senza schermata bianca o dati non verificati', async () => {
    transport.mockImplementation(() => Promise.resolve(jsonResponse({ code: 'riservato' })));
    start(`/commesse/${order.id}`);
    expect(await screen.findByRole('alert')).toHaveTextContent('risposta inattesa');
    expect(screen.queryByText('riservato')).not.toBeInTheDocument();
  });
  it('un GET completato dopo aver lasciato la pagina non sostituisce il nuovo modulo', async () => {
    let complete!: (response: Response) => void;
    const pending = new Promise<Response>(resolve => { complete = resolve; }); transport.mockReturnValue(pending);
    start(`/commesse/${order.id}`); fireEvent.click(screen.getByRole('link', { name: 'Nuova commessa' }));
    await act(async () => { complete(jsonResponse(order)); });
    expect(screen.getByRole('heading', { name: 'Nuova commessa' })).toBeInTheDocument();
    expect(screen.queryByText(order.code)).not.toBeInTheDocument();
  });
});

describe('accesso alle route e ritorno dal callback', () => {
  it.each(['/commesse', '/commesse/nuova', `/commesse/${order.id}`])('richiede un solo login per la route anonima %s', async path => {
    const { value } = start(path, session('anonymous'));
    await waitFor(() => expect(value.login).toHaveBeenCalledExactlyOnceWith(path)); expect(transport).not.toHaveBeenCalled();
  });
  it.each([['/commesse', 'Commesse'], ['/commesse/nuova', 'Nuova commessa'], [`/commesse/${order.id}`, 'Dettaglio commessa']])(
    'dal callback riapre %s', async (path, heading) => {
      start('/auth/callback', session('authenticated', { returnTo: path }));
      expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
      if (heading === 'Dettaglio commessa') await detailReady();
    });
  it('Accedi di nuovo passa il percorso corrente dopo sessione terminata senza login automatico', () => {
    const { value } = start(`/commesse/${order.id}`, session('ended'));
    expect(value.login).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('button', { name: 'Accedi di nuovo' }));
    expect(value.login).toHaveBeenCalledExactlyOnceWith(`/commesse/${order.id}`); expect(transport).not.toHaveBeenCalled();
  });
  it('la diagnostica mostra lo status del trasporto, senza fissarlo a 200', async () => {
    transport.mockImplementation(() => Promise.resolve(jsonResponse({ service: 'production' }, 202)));
    start('/diagnostica'); expect(await screen.findByText('HTTP 202 · {"service":"production"}')).toBeInTheDocument();
  });
  it('anche l’errore diagnostico conserva lo status HTTP reale', async () => {
    transport.mockImplementation(() => Promise.resolve(problemResponse(503)));
    start('/diagnostica'); expect(await screen.findByText('HTTP 503')).toBeInTheDocument();
  });
});
