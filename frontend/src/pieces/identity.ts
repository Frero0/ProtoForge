import { int32, integer } from '../validation';
export interface PieceRange { prefix: string; digits: number; quantity: number }
const separator = '-P';
export const pieceId = (range: PieceRange, n: number) => `${range.prefix}${String(n).padStart(range.digits, '0')}`;
/** Regola del contratto: {codice}-P{n}, con cifre pari al maggiore fra 3 e quelle della quantità. */
export function rangeOf(code: string, quantity: number): PieceRange {
  return { prefix: `${code}${separator}`, digits: Math.max(3, String(quantity).length), quantity };
}
/** Ricava la regola dagli estremi e la conferma con codice e quantità. Anche il codice può contenere «-P»: vale l'ultimo. */
export function rangeFrom(first: string, last: string, code: string, quantity: number): PieceRange | undefined {
  const split = first.lastIndexOf(separator) + separator.length;
  const range = { prefix: first.slice(0, split), digits: first.length - split, quantity };
  const expected = rangeOf(code, quantity);
  return range.prefix === expected.prefix && range.digits === expected.digits && first === pieceId(range, 1) && last === pieceId(range, quantity) ? range : undefined;
}
/** Numero del pezzo, solo se l'ID è scritto esattamente secondo la regola. */
export function pieceNumber(range: PieceRange, id: string): number | undefined {
  if (!id.startsWith(range.prefix)) return undefined;
  const digits = id.slice(range.prefix.length); const n = /^[0-9]+$/.test(digits) ? Number(digits) : 0;
  return integer(n, range.quantity) && pieceId(range, n) === id ? n : undefined;
}
/** Il numero scritto dalla persona: solo cifre, da 1 alla quantità. */
export function chosenNumber(range: PieceRange, value: string): number | undefined {
  return /^[0-9]{1,10}$/.test(value) && integer(Number(value), Math.min(range.quantity, int32)) ? Number(value) : undefined;
}
/** Primo pezzo mai verificato: scorre solo i pezzi verificati, in ordine di numero, mai la quantità. */
export function firstNeverInspected(range: PieceRange, inspected: { pieceId: string }[]): number | undefined {
  let candidate = 1;
  for (const piece of inspected) { if (pieceNumber(range, piece.pieceId) !== candidate) break; candidate++; }
  return candidate <= range.quantity ? candidate : undefined;
}
