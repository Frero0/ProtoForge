import { useMemo } from 'react';
import { useSession } from '../auth/SessionContext';
import { createApiClient, maintenance, production, quality, type ApiService } from './client';
function useServiceApi(service: ApiService) {
  const { token, expire } = useSession();
  return useMemo(() => createApiClient({ origin: window.location.origin, token, unauthorized: expire, service }), [token, expire, service]);
}
export const useProductionApi = () => useServiceApi(production);
export const useQualityApi = () => useServiceApi(quality);
export const useMaintenanceApi = () => useServiceApi(maintenance);
