import planningSource from '../../../contracts/work-planning/work-planning-v1.openapi.json?raw';
import qualitySource from '../../../contracts/quality/quality-inspections-v1.openapi.json?raw';
import reworkSource from '../../../contracts/rework/rework-v1.openapi.json?raw';
import maintenanceSource from '../../../contracts/maintenance/maintenance-v1.openapi.json?raw';
import stoppagesSource from '../../../contracts/machine-stoppages/machine-stoppages-v1.openapi.json?raw';
import specificationSource from '../../../contracts/work-order-specification/work-order-specification-v1.openapi.json?raw';
import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import { checkedError, contractCodes, isProblem, type Contract } from './problems';
import { problemText } from './problemText';
import { maintenanceData, planning, qualityData, reworkData, specificationData, stoppagesData } from '../test/plant';
const sources: [Contract, string, typeof qualityData][] = [['planning', planningSource, planning], ['quality', qualitySource, qualityData], ['rework', reworkSource, reworkData],
  ['maintenance', maintenanceSource, maintenanceData], ['stoppages', stoppagesSource, stoppagesData], ['specification', specificationSource, specificationData]];
const refusal = (code: string, status: number, extra: object = {}) => new ApiError('client', status, { code, problem: { type: 'about:blank', title: 'x', status, code, ...extra } });
describe('codici dei sei contratti', () => {
  it.each(sources)('%s: tutti i codici dell’OpenAPI, con lo stesso HTTP degli esempi', (contract, source, data) => {
    const codes = JSON.parse(source).components.schemas.Problem.properties.code.enum as string[];
    expect(Object.keys(contractCodes[contract]).sort()).toEqual([...codes].sort());
    for (const code of codes) { const example = data.examples.problems[code]; expect(isProblem(example, contract), code).toBe(true); }
  });
  it.each(sources.flatMap(([contract, , data]) => data.validationCounterexamples.filter(item => item.schema === 'Problem').map(item => ({ contract, ...item }))))(
    'rifiuta $id', ({ contract, value }) => expect(isProblem(value, contract)).toBe(false));
  it('un codice sconosciuto, di un altro contratto o con altro HTTP è una risposta non valida, incerta dopo un comando', () => {
    for (const error of [refusal('CODICE_NUOVO', 409), refusal('LOT_NOT_OPEN', 409), refusal('MACHINE_BUSY', 422), new ApiError('client', 409), new ApiError('client', 404)]) {
      expect(checkedError(error, 'planning', true)).toMatchObject({ kind: 'invalid', outcomeUnconfirmed: true });
      expect(checkedError(error, 'planning', false)).toMatchObject({ kind: 'invalid', outcomeUnconfirmed: false });
    }
    const mismatch = new ApiError('client', 409, { code: 'MACHINE_NOT_FOUND', problem: planning.examples.problems.MACHINE_NOT_FOUND });
    expect(checkedError(mismatch, 'planning', true)).toMatchObject({ kind: 'invalid' });
  });
  it('le macchine ferme non hanno i codici comuni e il numero atteso vale solo in Manutenzione', () => {
    for (const code of ['VALIDATION_ERROR', 'UNSUPPORTED_MEDIA_TYPE']) expect(isProblem(maintenanceData.examples.problems[code], 'stoppages')).toBe(false);
    const unexpected = maintenanceData.examples.problems.STOPPAGE_NUMBER_UNEXPECTED; expect(isProblem(unexpected, 'maintenance')).toBe(true);
    for (const wrong of [0, 1.5, '2', null, 2147483648]) expect(isProblem({ ...unexpected, expectedStoppageNumber: wrong }, 'maintenance')).toBe(false);
    expect(isProblem({ ...planning.examples.problems.MACHINE_STOPPED, expectedStoppageNumber: 1 }, 'planning')).toBe(false);
    // Stesso codice, HTTP diverso: 404 dove la macchina è nel percorso, 422 dove è nel corpo.
    expect(isProblem(maintenanceData.examples.problems.MACHINE_NOT_FOUND, 'planning')).toBe(false); expect(isProblem(planning.examples.problems.MACHINE_NOT_FOUND, 'maintenance')).toBe(false);
  });
  it('un 5xx resta un errore del servizio e perde un codice non riconosciuto', () => {
    expect(checkedError(new ApiError('server', 500, { code: 'X' }), 'quality', true)).toMatchObject({ kind: 'server', code: undefined, outcomeUnconfirmed: true });
    const database = new ApiError('server', 503, { code: 'DATABASE_UNAVAILABLE', problem: qualityData.examples.problems.DATABASE_UNAVAILABLE });
    expect(checkedError(database, 'quality', false)).toBe(database);
  });
});
describe('messaggi: ogni riga della tabella della scheda', () => {
  const rows: [string, number, string, string?][] = [
    ['UNSUPPORTED_MEDIA_TYPE', 415, 'Il servizio non ha accettato il formato della richiesta.', 'difetto da segnalare'],
    ['ORDER_NOT_FOUND', 404, 'Commessa non trovata.', 'un’altra commessa'], ['PIECE_NOT_FOUND', 404, 'Questo pezzo non appartiene alla commessa.'],
    ['OPERATION_NOT_FOUND', 404, 'Questa lavorazione non esiste nella commessa.', 'Aggiorna il piano'],
    ['OPERATION_ALREADY_COMPLETED', 409, 'La lavorazione è già completata: l’assegnazione non si può cambiare.', 'successiva'],
    ['MATERIALS_NOT_RESERVED', 409, 'Prima di assegnare serve una riserva materiali confermata.', 'richiedi la riserva'],
    ['OPERATION_OUT_OF_SEQUENCE', 409, 'Prima va completata la lavorazione precedente.', 'prossima'],
    ['OPERATION_NOT_ASSIGNED', 409, 'Non si può completare una lavorazione senza macchina e operatore.', 'Assegnala'],
    ['MACHINE_NOT_FOUND', 422, 'La macchina scelta non esiste.'], ['OPERATOR_NOT_FOUND', 422, 'L’operatore scelto non esiste.'],
    ['MACHINE_INCOMPATIBLE', 422, 'La macchina non può eseguire questa lavorazione.', 'compatibile'],
    ['OPERATOR_NOT_QUALIFIED', 422, 'L’operatore non è qualificato per questa lavorazione.', 'qualificato'],
    ['MACHINE_STOPPED', 409, 'La macchina è ferma.', 'un’altra macchina'], ['MACHINE_BUSY', 409, 'La macchina è impegnata in un’altra lavorazione.', 'si liberi'],
    ['OPERATOR_BUSY', 409, 'L’operatore è impegnato in un’altra lavorazione.', 'si liberi'],
    ['OPERATION_CHANGED', 412, 'La lavorazione è cambiata da quando l’hai letta: questo invio non ha registrato nulla.', 'decidi di nuovo'],
    ['MACHINE_ALREADY_STOPPED', 409, 'La macchina ha già un fermo aperto: il tuo non è stato registrato.', 'Leggi il fermo aperto'],
    ['MACHINE_NOT_STOPPED', 409, 'La macchina non ha un fermo aperto: non c’è nulla da ripristinare.', 'storico'],
    ['LOT_NOT_FOUND', 404, 'Il lotto non è ancora aperto.', 'continua a controllare'],
    ['SPECIFICATION_UNAVAILABLE', 503, 'Produzione non ha fornito la specifica della commessa.', 'Riprova tra poco'],
    ['LOT_NOT_OPEN', 409, 'Il lotto non è ancora aperto: la verifica non è stata registrata.', 'Attendi l’apertura'],
    ['INSPECTION_CONFLICT', 409, 'Questa verifica è già registrata con un contenuto diverso. Non si può correggere.', 'storico'],
    ['PIECE_ALREADY_ACCEPTED', 409, 'Il pezzo è già accettato.', 'altro pezzo'], ['REWORK_NOT_COMPLETED', 409, 'Il pezzo è respinto: si riverifica dopo la rilavorazione.', 'Attendi Produzione'],
    ['OUTCOME_NOT_AVAILABLE', 409, 'L’esito di questa verifica non è ancora arrivato in Produzione.', 'Attendi qualche istante'],
    ['PIECE_NOT_REJECTED', 409, 'Il pezzo non è respinto: non c’è nulla da rilavorare.', 'Aggiorna gli esiti'],
    ['REWORK_NOT_REQUESTED', 409, 'Per questa verifica non è stata decisa una rilavorazione.', 'Decidi prima']];
  it.each(rows)('%s', (code, status, message, action = '') => {
    const text = problemText(refusal(code, status), 'Produzione'); expect(text.message).toContain(message); expect(text.action ?? '').toContain(action);
  });
  it('Manutenzione: numero nel testo dei conflitti, numero atteso, macchina inesistente distinta dalla scelta sbagliata nel piano', () => {
    const text = (code: string, status = 409, extra = {}, context = {}) => problemText(refusal(code, status, extra), 'Manutenzione', context);
    expect(text('STOPPAGE_CONFLICT', 409, {}, { number: 3 })).toEqual({ message: 'Il fermo numero 3 è già registrato con un contenuto diverso. Non si può correggere.', action: 'Leggi lo storico della macchina.' });
    expect(text('RESTORATION_CONFLICT', 409, {}, { number: 2 }).message).toBe('Il ripristino del fermo numero 2 è già registrato con un contenuto diverso. Non si può correggere.');
    expect(text('STOPPAGE_NUMBER_UNEXPECTED', 409, { expectedStoppageNumber: 4 }).message).toBe('La situazione della macchina è cambiata: ora è atteso il numero 4.');
    expect(text('MACHINE_NOT_FOUND', 404)).toEqual({ message: 'Questa macchina non esiste.', action: 'Torna all’elenco delle macchine.' });
    expect(problemText(new ApiError('client', 400, { code: 'VALIDATION_ERROR', problem: maintenanceData.examples.problems.VALIDATION_ERROR }), 'Manutenzione').message).toBe('Richiesta non valida. description: Testo obbligatorio.');
  });
  it('MACHINE_STOPPED dopo un completamento propone di riassegnare o attendere, non di scegliere e basta', () => {
    const { message, action } = problemText(refusal('MACHINE_STOPPED', 409), 'Produzione', { completion: true }); expect(message).toBe('La macchina assegnata è ferma: il completamento non è stato registrato.');
    expect(action).toMatch(/Riassegna.*oppure attendi il ripristino.*si registra dopo il ripristino/);
  });
  it('VALIDATION_ERROR indica i campi, il database nomina il servizio, il numero atteso compare nel testo', () => {
    expect(problemText(new ApiError('client', 400, { code: 'VALIDATION_ERROR', problem: planning.examples.problems.VALIDATION_ERROR }), 'Produzione').message).toBe('Richiesta non valida. machineId: Formato non valido.');
    for (const service of ['Produzione', 'Qualità', 'Manutenzione'] as const) expect(problemText(new ApiError('server', 503, { code: 'DATABASE_UNAVAILABLE' }), service).message).toBe(`Il database di ${service} non è disponibile.`);
    expect(problemText(refusal('INSPECTION_NUMBER_UNEXPECTED', 409, { expectedInspectionNumber: 3 }), 'Qualità').message).toBe('Il pezzo è cambiato: ora è attesa la verifica numero 3.');
  });
  it('la tabella copre tutti i 33 codici distinti dei contratti', () => {
    const all = new Set(Object.values(contractCodes).flatMap(codes => Object.keys(codes)));
    expect(new Set([...rows.map(([code]) => code), 'VALIDATION_ERROR', 'DATABASE_UNAVAILABLE', 'INSPECTION_NUMBER_UNEXPECTED',
      'STOPPAGE_CONFLICT', 'RESTORATION_CONFLICT', 'STOPPAGE_NUMBER_UNEXPECTED'])).toEqual(all); expect(all.size).toBe(33);
  });
});
