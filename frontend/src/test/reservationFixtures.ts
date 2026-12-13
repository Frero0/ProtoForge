import source from '../../../contracts/material-reservations/material-reservations-demo-data.json?raw';
import schemaSource from '../../../contracts/material-reservations/material-reservations-v1.openapi.json?raw';
import type { Attempt } from '../reservations/model';
export const reservationDemo = JSON.parse(source) as {
  examples: Record<string, unknown>;
  validationCounterexamples: { id: string; schema: string; value: unknown }[];
  rejectionConsistencyCounterexamples: { id: string; problem: unknown }[];
};
export const reservationContract = JSON.parse(schemaSource);
export function attempt(name = 'productionReserved'): Attempt {
  return structuredClone(reservationDemo.examples[name]) as Attempt;
}
export const orderId = attempt().workOrderId;
export const requestId = attempt().requestId;
export const key = reservationDemo.examples.idempotencyKey as string;
