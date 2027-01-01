import { ApiError } from './client';
import { closed, int32, integer, record } from '../validation';
// Codici e HTTP dei sei contratti; il test li confronta con gli enum degli OpenAPI.
const common = { VALIDATION_ERROR: 400, UNSUPPORTED_MEDIA_TYPE: 415, DATABASE_UNAVAILABLE: 503 };
export const contractCodes = {
  planning: { ...common, ORDER_NOT_FOUND: 404, OPERATION_NOT_FOUND: 404, OPERATION_ALREADY_COMPLETED: 409, MATERIALS_NOT_RESERVED: 409,
    OPERATION_OUT_OF_SEQUENCE: 409, OPERATION_NOT_ASSIGNED: 409, MACHINE_NOT_FOUND: 422, OPERATOR_NOT_FOUND: 422, MACHINE_INCOMPATIBLE: 422,
    OPERATOR_NOT_QUALIFIED: 422, MACHINE_STOPPED: 409, MACHINE_BUSY: 409, OPERATOR_BUSY: 409, OPERATION_CHANGED: 412 },
  quality: { ...common, LOT_NOT_FOUND: 404, PIECE_NOT_FOUND: 404, LOT_NOT_OPEN: 409, INSPECTION_CONFLICT: 409, PIECE_ALREADY_ACCEPTED: 409,
    REWORK_NOT_COMPLETED: 409, INSPECTION_NUMBER_UNEXPECTED: 409 },
  rework: { ...common, ORDER_NOT_FOUND: 404, PIECE_NOT_FOUND: 404, OUTCOME_NOT_AVAILABLE: 409, PIECE_NOT_REJECTED: 409, REWORK_NOT_REQUESTED: 409 },
  maintenance: { ...common, MACHINE_NOT_FOUND: 404, STOPPAGE_CONFLICT: 409, RESTORATION_CONFLICT: 409, MACHINE_ALREADY_STOPPED: 409, MACHINE_NOT_STOPPED: 409,
    STOPPAGE_NUMBER_UNEXPECTED: 409 },
  stoppages: { DATABASE_UNAVAILABLE: 503 },
  specification: { VALIDATION_ERROR: 400, LOT_NOT_FOUND: 404, DATABASE_UNAVAILABLE: 503, SPECIFICATION_UNAVAILABLE: 503 },
} as const satisfies Record<string, Record<string, number>>;
export type Contract = keyof typeof contractCodes;
export interface Problem { type: string; title: string; status: number; code: string;
  errors?: { field: string; message: string }[]; expectedInspectionNumber?: number; expectedStoppageNumber?: number }
// Il numero atteso accompagna un solo codice: lì è obbligatorio, con gli altri è vietato.
const expectedNumber: Partial<Record<Contract, { code: string; field: string }>> = {
  quality: { code: 'INSPECTION_NUMBER_UNEXPECTED', field: 'expectedInspectionNumber' },
  maintenance: { code: 'STOPPAGE_NUMBER_UNEXPECTED', field: 'expectedStoppageNumber' } };
export function isProblem(value: unknown, contract: Contract): value is Problem {
  const expected = expectedNumber[contract];
  if (!record(value) || !closed(value, `type title status code detail instance errors ${expected?.field ?? ''}`)
    || typeof value.type !== 'string' || typeof value.title !== 'string' || !value.title || typeof value.code !== 'string') return false;
  const codes: Record<string, number> = contractCodes[contract];
  if (!Object.hasOwn(codes, value.code) || codes[value.code] !== value.status) return false;
  if (['detail', 'instance'].some(field => field in value && typeof value[field] !== 'string')) return false;
  if ('errors' in value && !(Array.isArray(value.errors) && value.errors.every(item => record(item) && closed(item, 'field message')
    && typeof item.field === 'string' && typeof item.message === 'string'))) return false;
  return !expected || (value.code === expected.code ? integer(value[expected.field], int32) : !(expected.field in value));
}
/** Un rifiuto è certo solo se il corpo rispetta il contratto; altrimenti dopo un comando l'esito resta incerto. */
export function checkedError(error: unknown, contract: Contract, command: boolean): unknown {
  if (!(error instanceof ApiError) || (error.kind !== 'client' && error.kind !== 'server')) return error;
  if (isProblem(error.problem, contract) && error.problem.status === error.status) return error;
  return error.kind === 'client' ? new ApiError('invalid', error.status, { outcomeUnconfirmed: command })
    : new ApiError('server', error.status, { outcomeUnconfirmed: command });
}
export function invalidResponse(status: number, command: boolean) { return new ApiError('invalid', status, { outcomeUnconfirmed: command }); }
/** Tempo massimo dei comandi: come la richiesta e il rilascio della riserva. */
export const commandOptions = { timeoutMs: 15000, recoverableCommand: true, expectJson: true };
