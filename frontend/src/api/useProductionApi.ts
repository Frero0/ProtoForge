import { useMemo } from 'react';
import { useSession } from '../auth/SessionContext';
import { createApiClient } from './client';
export function useProductionApi() {
  const { token, expire } = useSession();
  return useMemo(() => createApiClient({ origin: window.location.origin, token, unauthorized: expire }), [token, expire]);
}
