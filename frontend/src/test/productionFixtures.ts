import demoSource from '../../../contracts/production/work-orders-demo-data.json?raw';
import contractSource from '../../../contracts/production/work-orders-v1.openapi.json?raw';
import type { CreateWorkOrder, WorkOrder } from '../workOrders/model';
// Le fonti restano nel contratto: nessuna copia dei dati nel frontend.
export const demo = JSON.parse(demoSource) as {
  examples: { create: CreateWorkOrder; createdResponse: WorkOrder; secondCreate: CreateWorkOrder };
};
export const contract = JSON.parse(contractSource) as {
  components: { schemas: { CreateWorkOrder: unknown } };
  paths: Record<string, { post?: { responses: Record<string, { content?: Record<string, { example: unknown }> }> };
    get?: { responses: Record<string, { content?: Record<string, { example: unknown }> }> } }>;
};
export function jsonResponse(body: unknown, status = 200, contentType = 'application/json') {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } });
}
export function problemResponse(status: number) {
  if (status === 502) return new Response('', { status, headers: { 'X-ProtoForge-Proxy-Error': 'unavailable' } });
  const operation = status === 404 ? contract.paths['/api/production/work-orders/{orderId}'].get
    : contract.paths['/api/production/work-orders'].post;
  const body = operation?.responses[String(status)]?.content?.['application/problem+json'].example;
  return jsonResponse(body ?? {}, status, 'application/problem+json');
}
