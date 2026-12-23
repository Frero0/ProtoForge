import { useCallback, useEffect, useState } from 'react';
import { useSession } from './SessionContext';
/** Quanto il tempo massimo di una lettura: una lettura avviata prima del margine si conclude con il token ancora valido. */
export const expiryMargin = 10000;
const longestTimer = 2 ** 31 - 1;
/** Non rinnova e non chiude nulla: un 401 reale continua a passare da `expire`. */
export function useTokenExpiry() {
  const expiresAt = useSession().user?.expires_at;
  const limit = expiresAt === undefined ? Infinity : expiresAt * 1000 - expiryMargin;
  const isExpired = useCallback(() => Date.now() >= limit, [limit]);
  const [expired, setExpired] = useState(isExpired);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Con la scheda nascosta o il PC sospeso il timer può arrivare tardi: al ritorno si ricontrolla l'orologio.
    const check = () => {
      clearTimeout(timer); const over = isExpired(); setExpired(over);
      if (!over && Number.isFinite(limit)) timer = setTimeout(check, Math.min(limit - Date.now(), longestTimer));
    };
    check(); document.addEventListener('visibilitychange', check);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', check); };
  }, [isExpired, limit]);
  return { expired, isExpired };
}
