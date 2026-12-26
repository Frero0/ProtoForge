// Controlli scritti a mano, comuni alle risposte dei servizi. Un oggetto con campi estranei non è conforme.
export const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function closed(value: Record<string, unknown>, fields: string) { return Object.keys(value).every(key => fields.split(' ').includes(key)); }
export function matches(value: unknown, pattern: RegExp): value is string { return typeof value === 'string' && pattern.test(value); }
export const int32 = 2147483647;
// Una versione int64 fuori dagli interi sicuri sarebbe arrotondata da JSON.parse: non è confrontabile, quindi non è valida.
export const integer = (v: unknown, max = Number.MAX_SAFE_INTEGER, min = 1): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
export const utc = (v: unknown): v is string => matches(v, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z(?![\s\S])/) && Number.isFinite(Date.parse(v));
export const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && [...v].length <= max;
export const orderCode = (v: unknown): v is string => matches(v, /^[A-Z0-9][A-Z0-9-]{0,31}(?![\s\S])/);
/** Macchina o operatore dell'anagrafica: confronto esatto, in maiuscolo. */
export const resourceId = (v: unknown): v is string => matches(v, /^[A-Z0-9][A-Z0-9-]{0,31}(?![\s\S])/);
// Le frazioni di secondo hanno lunghezza variabile e più cifre di quante ne conservi Date.
export const comparable = (instant: string) => `${instant.slice(0, 19)}.${instant.slice(20, -1).padEnd(9, '0')}`;
export const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const increasing = (values: number[]) => values.every((value, index) => index === 0 || value > values[index - 1]);
export const distinct = (values: unknown[]) => new Set(values).size === values.length;
