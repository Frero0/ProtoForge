import type { WorkOrder } from './model';
// Solo testi a schermo: i valori del contratto restano quelli ricevuti dal servizio.
export const orderStatusLabels: Record<WorkOrder['status'], string> = { CREATED: 'Creata' };
export const quoteStatusLabels: Record<WorkOrder['quote']['status'], string> = { ACCEPTED: 'Accettato' };
const day = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const time = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
const precise = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' });
/** Data italiana leggibile. Resta in UTC, come l'istante inviato dal servizio. */
export function readableInstant(value: string, seconds = false) {
  const instant = new Date(value);
  return `${day.format(instant)}, ${(seconds ? precise : time).format(instant)} UTC`;
}
/** Solo notazione: si lavora sul testo ricevuto, perché un numero perderebbe cifre nelle quantità più lunghe.
 * I decimali tutti zero non si mostrano; altrimenti restano tutti, per ogni unità. */
export const italian = (value: string) => {
  const [whole, decimals] = value.split('.');
  return whole.replace(/\B(?=(?:\d{3})+$)/g, '.') + (/[1-9]/.test(decimals ?? '') ? `,${decimals}` : '');
};
