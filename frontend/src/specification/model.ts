import { isOrderId } from '../routing';
import { closed, int32, integer, matches, record, sameId, text } from '../validation';
/** Specifica salvata nella commessa: la conserva Produzione e Qualità la inoltra, senza copie. */
export interface Specification { workOrderId: string; specificationId: string; specificationRevision: number; title: string; materialCode: string; tolerances: string }
export function isSpecification(value: unknown, orderId: string): value is Specification {
  return record(value) && closed(value, 'workOrderId specificationId specificationRevision title materialCode tolerances')
    && isOrderId(value.workOrderId) && sameId(value.workOrderId, orderId) && matches(value.specificationId, /^[A-Z0-9][A-Z0-9-]{0,63}(?![\s\S])/)
    && integer(value.specificationRevision, int32) && text(value.title, 255) && text(value.materialCode, 64) && text(value.tolerances, 1024);
}
