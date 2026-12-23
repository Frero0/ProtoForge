import eventsSource from '../../../contracts/events/events-demo-data.json?raw';
import { describe, expect, it } from 'vitest';
import { planning } from '../test/plant';
import { chosenNumber, firstNeverInspected, pieceId, pieceNumber, rangeFrom, rangeOf } from './identity';
const counterexamples = (JSON.parse(eventsSource) as { pieceIdentityCounterexamples: { workOrderCode: string; quantity: number; pieceId: string; reason: string }[] }).pieceIdentityCounterexamples;
describe('identità dei pezzi', () => {
  it.each(planning.pieceIdentityExamples)('$workOrderCode, quantità $quantity', ({ workOrderCode, quantity, first, last }) => {
    const range = rangeFrom(first, last, workOrderCode, quantity)!; expect(range).toEqual(rangeOf(workOrderCode, quantity));
    expect([pieceId(range, 1), pieceId(range, quantity)]).toEqual([first, last]); expect([pieceNumber(range, first), pieceNumber(range, last)]).toEqual([1, quantity]);
    expect(firstNeverInspected(range, [])).toBe(1); expect(chosenNumber(range, String(quantity))).toBe(quantity); expect(chosenNumber(range, String(quantity + 1))).toBeUndefined();
  });
  it.each(counterexamples)('rifiuta $pieceId: $reason', ({ workOrderCode, quantity, pieceId: id }) => expect(pieceNumber(rangeOf(workOrderCode, quantity), id)).toBeUndefined());
  it('usa l’ultimo «-P», perché anche il codice può contenerlo', () => {
    const range = rangeFrom('PF-P1-PZ-P001', 'PF-P1-PZ-P020', 'PF-P1-PZ', 20)!; expect(pieceId(range, 7)).toBe('PF-P1-PZ-P007');
    expect(rangeFrom('A-P001-P001', 'A-P001-P005', 'A-P001', 5)).toMatchObject({ prefix: 'A-P001-P', digits: 3 }); expect(pieceNumber(range, 'PF-P1-PZ-P007')).toBe(7);
  });
  it.each([['PF-026-P001', 'PF-026-P021', 'PF-026', 20], ['PF-026-P0001', 'PF-026-P0020', 'PF-026', 20], ['PF-027-P001', 'PF-026-P020', 'PF-026', 20],
    ['PF-026-P000', 'PF-026-P020', 'PF-026', 20], ['PF-026-P001', 'PF-026-P020', 'PF-027', 20], ['', '', 'PF-026', 20]])('estremi incoerenti %s…%s', (first, last, code, quantity) =>
    expect(rangeFrom(first, last, code, quantity)).toBeUndefined());
  it.each(['0', '-1', '1.0', '1e1', ' 1', '', '21', '٣', '99999999999999999999'])('non accetta il numero %j', value => expect(chosenNumber(rangeOf('PF-026', 20), value)).toBeUndefined());
  it('trova il primo mai verificato anche con verifiche non consecutive e con la quantità massima', () => {
    const range = rangeOf('PF-MAX', 2147483647); const done = (...numbers: number[]) => numbers.map(n => ({ pieceId: pieceId(range, n) }));
    expect(firstNeverInspected(range, done(1, 2, 4, 2147483647))).toBe(3); expect(firstNeverInspected(range, done(2, 3))).toBe(1);
    expect(firstNeverInspected(rangeOf('A', 3), [1, 2, 3].map(n => ({ pieceId: pieceId(rangeOf('A', 3), n) })))).toBeUndefined();
  });
});
