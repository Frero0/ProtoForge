import { describe, expect, it } from 'vitest';
import { attempt, orderId, requestId, reservationDemo, reservationContract } from '../test/reservationFixtures';
import { isAttempt, isDecision, isDemand, isPersistedRejection, sameObservation } from './model';
describe('stati e identità del contratto materiali', () => {
  it.each(['productionPending', 'productionUnknown', 'productionReserved', 'productionRejected', 'productionReleasePending',
    'productionReleased', 'productionMaterialNotUsable', 'productionActiveReservationRejected'])('accetta %s dalla fonte unica', name => {
    expect(isAttempt(attempt(name), orderId, requestId)).toBe(true);
  });
  it.each(['workOrderId', 'requestId'])('rifiuta associazione %s diversa', field => {
    const data = attempt(); data[field as 'requestId'] = '00000000-0000-0000-0000-000000000001';
    expect(isAttempt(data, orderId, requestId)).toBe(false);
  });
  it('confronta gli UUID per identità anche in maiuscolo', () => {
    expect(isAttempt(attempt(), orderId.toUpperCase(), requestId.toUpperCase())).toBe(true);
  });
  it.each(['status', 'intent', 'lastObserved', 'demand', 'localVersion', 'createdAt'])('rifiuta un campo %s mancante', field => {
    const data = { ...attempt() } as Record<string, unknown>; delete data[field]; expect(isAttempt(data, orderId)).toBe(false);
  });
  it('rifiuta stato e decisione discordanti, proprietà estranee e fabbisogno incoerente', () => {
    expect(isAttempt({ ...attempt(), status: 'RELEASED' }, orderId)).toBe(false);
    expect(isAttempt({ ...attempt(), extra: true }, orderId)).toBe(false);
    const data = attempt(); data.demand.lines[0].quantity = '21.000'; expect(isAttempt(data, orderId)).toBe(false);
  });
  it.each(reservationDemo.validationCounterexamples.filter(x => x.schema === 'PersistedRejectionProblem'))('rifiuta $id', item => {
    expect(isPersistedRejection(item.value, orderId)).toBe(false);
  });
  it.each(reservationDemo.rejectionConsistencyCounterexamples)('rifiuta incoerenza $id', item => {
    expect(isPersistedRejection(item.problem, orderId, attempt().demand.lines)).toBe(false);
  });
  it.each(['productionInsufficientStockProblem', 'productionMaterialNotUsableProblem', 'productionActiveReservationProblem'])(
    'accetta rifiuto autorevole %s', name => expect(isPersistedRejection(reservationDemo.examples[name], orderId)).toBe(true));
  it('non confonde un conflitto locale con una decisione persistita', () => {
    expect(isPersistedRejection(reservationDemo.examples.productionLocalActiveConflictProblem, orderId)).toBe(false);
  });
  it('non arrotonda, normalizza o accetta quantità frazionarie PCE', () => {
    const demand = attempt().demand;
    for (const bad of ['20.000\n', '020.000', '0.000', '20', '2e1', '20.001']) {
      expect(isDemand({ ...demand, lines: [{ ...demand.lines[0], quantity: bad }, demand.lines[1]] })).toBe(false);
    }
    const decision = attempt('productionRejected').lastObserved!;
    expect(isDecision({ ...decision, shortages: [{ ...decision.shortages![0], available: '0.125' }] })).toBe(false);
  });
  it('copre esattamente tutti gli stati del ProductionAttempt OpenAPI', () => {
    const states = ['PENDING', 'UNKNOWN', 'RESERVED', 'REJECTED', 'RELEASE_PENDING', 'RELEASED'];
    expect(reservationContract.components.schemas.ProductionAttempt.properties.status.enum).toEqual(states);
  });
  it('confronta decisioni e osservazioni per contenuto, non per ordine JSON', () => {
    const data = attempt(); const reordered = Object.fromEntries(Object.entries(data).reverse());
    expect(sameObservation(data, reordered)).toBe(true);
    const problem = structuredClone(reservationDemo.examples.productionInsufficientStockProblem) as { shortages: unknown[] };
    const line = problem.shortages[0] as Record<string, unknown>;
    problem.shortages[0] = Object.fromEntries(Object.entries(line).reverse());
    expect(isPersistedRejection(problem, orderId)).toBe(true);
  });
});
