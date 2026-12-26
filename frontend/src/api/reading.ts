import type { ApiResponse } from './client';
import { checkedError, invalidResponse, type Contract } from './problems';
/** Una lettura è valida solo con 200 e un corpo conforme al contratto. */
export async function readValid<T>(contract: Contract, call: Promise<ApiResponse>, valid: (data: unknown) => data is T): Promise<T> {
  let response: ApiResponse;
  try { response = await call; } catch (error) { throw checkedError(error, contract, false); }
  if (response.status !== 200 || !valid(response.data)) throw invalidResponse(response.status, false);
  return response.data;
}
/** Un comando è confermato solo da uno degli stati HTTP previsti e da un corpo che lo dimostra. */
export async function sendValid<T>(contract: Contract, call: Promise<ApiResponse>, statuses: number[], valid: (data: unknown, status: number) => data is T): Promise<{ result: T; replay: boolean }> {
  let response: ApiResponse;
  try { response = await call; } catch (error) { throw checkedError(error, contract, true); }
  if (!statuses.includes(response.status) || !valid(response.data, response.status)) throw invalidResponse(response.status, true);
  return { result: response.data, replay: statuses.includes(201) && response.status === 200 };
}
