import { readableInstant } from '../workOrders/presentation';
/** Data italiana a schermo; il valore ricevuto dal servizio resta nell'attributo. */
export function Instant({ value }: { value: string }) {
  return <time dateTime={value} title={value}>{readableInstant(value, true)}</time>;
}
