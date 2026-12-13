const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isOrderId(value: unknown): value is string {
  return typeof value === 'string' && value.length === 36 && uuid.test(value);
}
export function allowedReturnPath(value: unknown): string {
  if (typeof value !== 'string') return '/diagnostica';
  if (['/diagnostica', '/commesse', '/commesse/nuova'].includes(value)) return value;
  const prefix = '/commesse/';
  if (value.startsWith(prefix) && isOrderId(value.slice(prefix.length))) return value;
  const reservation = /^\/commesse\/([^/]+)\/riserve\/([^/]+)$/.exec(value);
  if (reservation && isOrderId(reservation[1]) && isOrderId(reservation[2])) return value;
  return '/diagnostica';
}
