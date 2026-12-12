import { describe, expect, it } from 'vitest';
import { contract, demo } from '../test/productionFixtures';
import { createConstraints, isWorkOrder, orderFields, validateOrderForm, type OrderField, type OrderForm } from './model';
const form = (): OrderForm => Object.fromEntries(Object.entries(demo.examples.create).map(([field, value]) => [field, String(value)])) as OrderForm;
describe('validazione pura della commessa e contratto', () => {
  it('mantiene i vincoli esattamente allineati allo schema OpenAPI', () => {
    expect(createConstraints).toEqual(contract.components.schemas.CreateWorkOrder);
  });
  it.each([demo.examples.create, demo.examples.secondCreate])('accetta i dati del contratto senza fissare il caso PF-026: %j', example => {
    const values = Object.fromEntries(Object.entries(example).map(([field, value]) => [field, String(value)])) as OrderForm;
    expect(validateOrderForm(values)).toEqual({ errors: {}, value: example });
  });
  it('accetta i limiti e converte soltanto i numeri già validati', () => {
    const values = { ...form(), code: 'A'.repeat(32), specificationId: 'B'.repeat(64), quoteId: 'C'.repeat(64), quantity: '2147483647', specificationRevision: '1' };
    expect(validateOrderForm(values).value).toEqual({ ...values, quantity: 2147483647, specificationRevision: 1 });
  });
  it.each(orderFields)('rifiuta il campo obbligatorio vuoto %s', field => {
    const result = validateOrderForm({ ...form(), [field]: '' });
    expect(result.value).toBeUndefined(); expect(result.errors[field]).toBe('Campo obbligatorio.');
  });
  it.each(['pf-026', '-PF', ' PF-026', 'PF-026 ', 'A_B', 'À', 'A/B', 'A'.repeat(33), 'PF-026\n'])(
    'non corregge o accetta il codice %j', code => {
      const values = { ...form(), code }; const before = { ...values };
      expect(validateOrderForm(values).errors.code).toBeTruthy(); expect(values).toEqual(before);
    });
  for (const field of ['specificationId', 'quoteId'] as const) {
    it.each(['lower', '-REF', 'REF ', 'REF\n', 'R'.repeat(65)])(`rifiuta ${field} non conforme: %j`, value => {
      expect(validateOrderForm({ ...form(), [field]: value }).errors[field]).toBeTruthy();
    });
  }
  for (const field of ['quantity', 'specificationRevision'] as const) {
    it.each(['0', '-1', '+1', '1.0', '1.5', '1e2', '1E2', ' 1', '1 ', '1\n', '0x10', 'NaN', 'Infinity', '2147483648', '9'.repeat(400)])(
      `rifiuta ${field} senza coercizione parziale: %j`, value => {
        expect(validateOrderForm({ ...form(), [field]: value }).errors[field]).toBeTruthy();
      });
  }
  it('segnala tutti i campi non validi senza costruire un payload', () => {
    const result = validateOrderForm(Object.fromEntries(orderFields.map(field => [field, ''])) as Record<OrderField, string>);
    expect(Object.keys(result.errors)).toEqual(orderFields); expect(result.value).toBeUndefined();
  });
});
describe('controllo delle risposte prima del rendering', () => {
  it('riconosce lo snapshot completo della fonte', () => expect(isWorkOrder(demo.examples.createdResponse)).toBe(true));
  it.each([null, {}, { ...demo.examples.createdResponse, quantity: 0 }, { ...demo.examples.createdResponse, status: 'DONE' },
    { ...demo.examples.createdResponse, createdAt: 'non una data' }, { ...demo.examples.createdResponse, specification: {} },
    { ...demo.examples.createdResponse, quote: null }, { ...demo.examples.createdResponse, id: 'id-errato' },
    { ...demo.examples.createdResponse, specification: { ...demo.examples.createdResponse.specification, operations: [null] } }])(
    'rifiuta risposte incomplete o inattese senza renderizzare campi non verificati: %j', value => {
      expect(isWorkOrder(value)).toBe(false);
    });
});
