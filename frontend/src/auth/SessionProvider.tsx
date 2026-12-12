import { allowedReturnPath } from '../routing';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from 'react-oidc-context';
import type { UserManager } from 'oidc-client-ts';
import { SessionContext, type Session } from './SessionContext';
import { appOrigin, cleanCallbackUrl, issuer } from './oidc';

export function SessionProvider({ manager, children }: { manager: UserManager; children: ReactNode }) {
  const auth = useAuth();
  const [ended, setEnded] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const navigationPending = useRef(false);
  const ending = useRef(false);
  const latestUser = useRef(auth.user);
  latestUser.current = auth.user;

  useEffect(() => {
    if (auth.error && window.location.pathname === '/auth/callback') cleanCallbackUrl();
  }, [auth.error]);

  const expire = useCallback(async () => {
    if (ending.current) return;
    ending.current = true;
    setEnded(true);
    setMessage('Sessione terminata. Accedi di nuovo per continuare.');
    await manager.removeUser();
  }, [manager]);

  const login = useCallback(async (path: string) => {
    if (navigationPending.current) return;
    navigationPending.current = true;
    setBusy(true); setMessage('');
    try {
      await manager.clearStaleState();
      // Controllo fresco: i metadata della libreria possono essere già in cache.
      const available = await fetch(`${issuer}/.well-known/openid-configuration`, {
        credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(5000),
      });
      if (!available.ok) throw new Error('Emittente non disponibile');
      await manager.signinRedirect({ state: { returnTo: allowedReturnPath(path) } });
    } catch {
      ending.current = true;
      setEnded(true);
      setMessage('Keycloak non è raggiungibile oppure il login non è riuscito. Riprova.');
      navigationPending.current = false; setBusy(false);
    }
  }, [manager]);

  const logout = useCallback(async () => {
    if (navigationPending.current) return;
    navigationPending.current = true; ending.current = true;
    const idToken = latestUser.current?.id_token;
    setEnded(true); setBusy(true);
    setMessage('Uscita in corso…');
    try {
      if (!idToken) throw new Error('Sessione locale assente');
      // I metadata del login possono essere in cache: verificare prima del redirect.
      const available = await fetch(`${issuer}/.well-known/openid-configuration`, {
        credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(5000),
      });
      if (!available.ok) throw new Error('Emittente non disponibile');
      // L'hint viene acquisito prima che signoutRedirect rimuova User dalla memoria.
      await manager.signoutRedirect({ id_token_hint: idToken,
        post_logout_redirect_uri: `${appOrigin}/`, state: { logout: true } });
    } catch {
      await manager.removeUser();
      setMessage('Sessione locale chiusa. Non è stato possibile confermare l’uscita da Keycloak.');
      setBusy(false); navigationPending.current = false;
    }
  }, [manager]);

  const token = useCallback(() => ending.current ? undefined : latestUser.current?.access_token, []);
  const status: Session['status'] = auth.isLoading ? 'loading' : busy ? 'redirecting'
    : ended ? 'ended' : auth.user ? 'authenticated' : auth.error ? 'error' : 'anonymous';
  const session = useMemo<Session>(() => ({ status, user: ended ? null : auth.user,
    message: message || (auth.error ? 'Accesso non completato. Puoi riprovare dalla pagina iniziale.' : ''),
    login, logout, expire, token }), [status, ended, auth.user, auth.error, message, login, logout, expire, token]);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
