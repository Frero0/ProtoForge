import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from './SessionContext';
/** Quanto il tempo massimo di due letture in sequenza: se il rinnovo non riesce, si concludono con il token ancora valido. */
export const expiryMargin = 20000;
const longestTimer = 2 ** 31 - 1;
/** Non rinnova e non chiude nulla. Vale come scaduta anche una sessione finita. `isExpired` è stabile: un rinnovo sposta `limit` senza ricreare chi la usa. */
export function useTokenExpiry() {
  const { status, user } = useSession(); const expiresAt = user?.expires_at;
  const limit = status !== 'authenticated' ? 0 : expiresAt === undefined ? Infinity : expiresAt * 1000 - expiryMargin;
  const latest = useRef(limit); latest.current = limit;
  const isExpired = useCallback(() => Date.now() >= latest.current, []);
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
  return { expired, isExpired, limit };
}
