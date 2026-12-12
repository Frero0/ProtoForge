import { isOrderId } from '../routing';

// Vincoli di CreateWorkOrder; il test di contratto li confronta con l'OpenAPI versionata.
export const createConstraints = {
  type: 'object', additionalProperties: false,
  properties: {
    code: { type: 'string', minLength: 1, maxLength: 32, pattern: '^[A-Z0-9][A-Z0-9-]{0,31}$' },
    quantity: { type: 'integer', format: 'int32', minimum: 1, maximum: 2147483647 },
    specificationId: { type: 'string', pattern: '^[A-Z0-9][A-Z0-9-]{0,63}$', maxLength: 64 },
    specificationRevision: { type: 'integer', format: 'int32', minimum: 1, maximum: 2147483647 },
    quoteId: { type: 'string', pattern: '^[A-Z0-9][A-Z0-9-]{0,63}$', maxLength: 64 },
  },
  required: ['code', 'quantity', 'specificationId', 'specificationRevision', 'quoteId'],
} as const;
export interface CreateWorkOrder {
  code: string; quantity: number; specificationId: string; specificationRevision: number; quoteId: string;
}
export type OrderField = keyof CreateWorkOrder;
export type OrderForm = Record<OrderField, string>;
export type FieldErrors = Partial<Record<OrderField, string>>;
export const orderFields: readonly OrderField[] = ['code', 'quantity', 'specificationId', 'specificationRevision', 'quoteId'];
export const emptyOrderForm: OrderForm = { code: '', quantity: '', specificationId: '', specificationRevision: '', quoteId: '' };
export const fieldLabels: Record<OrderField, string> = {
  code: 'Codice commessa', quantity: 'Quantità', specificationId: 'ID specifica',
  specificationRevision: 'Revisione della specifica', quoteId: 'ID preventivo',
};
function matches(value: string, pattern: string) {
  // Il solo $ di JavaScript ammette una newline finale: deve corrispondere l'intero valore.
  return new RegExp(pattern).exec(value)?.[0] === value;
}
function validText(value: unknown, rules: { pattern: string; maxLength: number }): value is string {
  return typeof value === 'string' && value.length <= rules.maxLength && matches(value, rules.pattern);
}
function positiveInteger(value: unknown, maximum = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= maximum;
}
export function validateOrderForm(form: OrderForm): { errors: FieldErrors; value?: CreateWorkOrder } {
  const errors: FieldErrors = {};
  for (const field of orderFields) {
    const value = form[field];
    if (typeof value !== 'string' || value.length === 0) { errors[field] = 'Campo obbligatorio.'; continue; }
    const rules = createConstraints.properties[field];
    if (rules.type === 'string') {
      if (!validText(value, rules)) errors[field] = `Usa da 1 a ${rules.maxLength} caratteri: maiuscole ASCII, cifre e trattini; inizia con una lettera o cifra.`;
    } else if (/[^0-9]/.test(value) || !positiveInteger(Number(value), rules.maximum)) {
      errors[field] = 'Inserisci un intero da 1 a 2147483647, senza decimali, esponenti o spazi.';
    }
  }
  if (Object.keys(errors).length) return { errors };
  return { errors, value: { code: form.code, quantity: Number(form.quantity), specificationId: form.specificationId,
    specificationRevision: Number(form.specificationRevision), quoteId: form.quoteId } };
}
export interface WorkOrder {
  id: string; code: string; quantity: number; status: 'CREATED'; createdAt: string;
  specification: { id: string; revision: number; title: string; materialCode: string; tolerances: string;
    operations: { sequence: number; code: string; description: string }[] };
  quote: { id: string; status: 'ACCEPTED'; quantity: number };
}
function record(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }
function text(value: unknown, max: number): value is string { return typeof value === 'string' && value.length > 0 && value.length <= max; }
export function isWorkOrder(value: unknown): value is WorkOrder {
  if (!record(value) || !isOrderId(value.id) || !validText(value.code, createConstraints.properties.code)
    || !positiveInteger(value.quantity, 2147483647) || value.status !== 'CREATED'
    || typeof value.createdAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value.createdAt)
    || !Number.isFinite(Date.parse(value.createdAt))) return false;
  const spec = value.specification; const quote = value.quote;
  return record(spec) && validText(spec.id, createConstraints.properties.specificationId)
    && positiveInteger(spec.revision) && text(spec.title, 255) && text(spec.materialCode, 64) && text(spec.tolerances, 1024)
    && Array.isArray(spec.operations) && spec.operations.length > 0
    && spec.operations.every(op => record(op) && positiveInteger(op.sequence) && text(op.code, 64) && text(op.description, 1024))
    && record(quote) && validText(quote.id, createConstraints.properties.quoteId)
    && quote.status === 'ACCEPTED' && positiveInteger(quote.quantity, 2147483647);
}
