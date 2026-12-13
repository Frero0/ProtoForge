import { useMemo } from 'react';
import { useProductionApi } from '../api/useProductionApi';
import { ReservationWorkflow, readLocal, type LocalReservation } from './workflow';
export const browserStorage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
  removeItem: (key: string) => window.localStorage.removeItem(key),
};
export function localView(orderId: string): { local: LocalReservation; error?: unknown } {
  try { return { local: readLocal(orderId, browserStorage) }; } catch (error) { return { local: {}, error }; }
}
export function useReservationWorkflow(orderId: string) {
  const api = useProductionApi();
  return useMemo(() => new ReservationWorkflow(api, orderId, browserStorage), [api, orderId]);
}
