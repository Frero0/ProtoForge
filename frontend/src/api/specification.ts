import type { ApiClient } from './client';
import { readValid } from './reading';
import { isSpecification } from '../specification/model';
import { isOrderId } from '../routing';
/** La rotta è di Qualità, che chiede la specifica a Produzione. */
export function readSpecification(api: ApiClient, orderId: string, signal?: AbortSignal) {
  if (!isOrderId(orderId)) throw new Error('ID non valido');
  return readValid('specification', api.get(`/api/quality/work-orders/${orderId}/specification`, signal, { expectJson: true }), data => isSpecification(data, orderId));
}
