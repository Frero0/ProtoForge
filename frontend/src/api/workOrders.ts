import { ApiError, type ApiClient, type ApiResponse } from './client';
import { isWorkOrder, type CreateWorkOrder } from '../workOrders/model';
import { isOrderId } from '../routing';
const endpoint = '/api/production/work-orders';
function orderResponse(response: ApiResponse, expectedStatus: number, write = false) {
  if (response.status !== expectedStatus || !isWorkOrder(response.data)) {
    throw new ApiError('invalid', response.status, { outcomeUnconfirmed: write });
  }
  return { order: response.data, status: response.status };
}
export async function createWorkOrder(api: ApiClient, input: CreateWorkOrder) {
  return orderResponse(await api.post(endpoint, input), 201, true);
}
export async function readWorkOrder(api: ApiClient, id: string, signal?: AbortSignal) {
  if (!isOrderId(id)) throw new Error('ID non valido');
  const result = orderResponse(await api.get(`${endpoint}/${id}`, signal), 200);
  if (result.order.id.toLowerCase() !== id.toLowerCase()) throw new ApiError('invalid', result.status);
  return result;
}
