import { describe, expect, it } from 'vitest';
import { PF026, PFD005, specificationData } from '../test/plant';
import { isSpecification, type Specification } from './model';
const example = (name = 'pf026') => structuredClone(specificationData.examples[name]) as Specification;
const changed = (change: Record<string, unknown>) => isSpecification({ ...example(), ...change }, PF026);
describe('specifica ricevuta da Qualità', () => {
  it('accetta gli esempi del contratto, anche con l’ID della commessa in maiuscolo', () => {
    expect(isSpecification(example(), PF026)).toBe(true); expect(isSpecification(example('pfDemo005'), PFD005)).toBe(true); expect(isSpecification(example(), PF026.toUpperCase())).toBe(true);
  });
  it.each([...specificationData.validationCounterexamples, ...specificationData.semanticCounterexamples])('rifiuta $id', ({ value }) => expect(isSpecification(value, PF026)).toBe(false));
  it.each(['workOrderId', 'specificationId', 'specificationRevision', 'title', 'materialCode', 'tolerances'])('rifiuta una risposta senza %s', field => {
    const value: Record<string, unknown> = { ...example() }; delete value[field]; expect(isSpecification(value, PF026)).toBe(false); expect(changed({ [field]: null })).toBe(false);
  });
  it('conta i caratteri come il contratto e rispetta i limiti', () => {
    for (const [field, max] of [['title', 255], ['materialCode', 64], ['tolerances', 1024]] as const) { expect(changed({ [field]: '𝛿'.repeat(max) })).toBe(true); expect(changed({ [field]: 'x'.repeat(max + 1) })).toBe(false); }
    expect(changed({ specificationId: 'A'.repeat(64) })).toBe(true); expect(changed({ specificationId: 'A'.repeat(65) })).toBe(false); expect(changed({ specificationId: 'SPEC\n' })).toBe(false);
    expect(changed({ specificationRevision: 2147483647 })).toBe(true); for (const wrong of [2147483648, 1.5, -1]) expect(changed({ specificationRevision: wrong })).toBe(false);
  });
  it.each([null, [], 'testo', 1])('rifiuta %j', value => expect(isSpecification(value, PF026)).toBe(false));
});
