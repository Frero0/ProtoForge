import { allowedReturnPath } from '../routing';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useAuth } from 'react-oidc-context';
import type { User, UserManager } from 'oidc-client-ts';
import { SessionContext, sessionEnded, type Session } from './SessionContext';
import { Renewal, type RenewalPhase } from './Renewal';
import { signedOut } from './signedOut';
import { appOrigin, cleanCallbackUrl, issuer } from './oidc';

const afterLogout = 'Sei uscito da ProtoForge e da Keycloak. Se sei entrato con un account esterno, per esempio Google o GitHub, quell’account resta aperto nel browser.';
export function SessionProvider({ manager, children }: { manager: UserManager; children: ReactNode }) {
  const auth = useAuth();
  const [ended, setEnded] = useState(false);
  /** Ultima persona entrata: a sessione finita serve a conservare la pagina già aperta, ma nome e menu non si vedono più. Dopo l'uscita non c'è più nessuno. */
  const [last, setLast] = useState<User | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<RenewalPhase>('regular');
  const navigationPending = useRef(false);
  const ending = useRef(false);
  const left = useSyncExternalStore(signedOut.subscribe, signedOut.read);
  const latestUser = useRef(auth.user);
  latestUser.current = auth.user;

  useEffect(() => {
    if (auth.error && window.location.pathname === '/auth/callback') cleanCallbackUrl();
  }, [auth.error]);

  const finish = useCallback(async () => {
    if (ending.current) return;
    ending.current = true;
    setLast(latestUser.current ?? null); setEnded(true);
    setMessage(sessionEnded);
    await manager.removeUser();
  }, [manager]);
  const [renewal] = useState(() => new Renewal(manager, { ended: () => void finish(), phase: setPhase }));
  // Prima degli effetti delle pagine, che leggono subito e hanno bisogno del token.
  useLayoutEffect(() => { if (auth.user) renewal.follow(auth.user); }, [renewal, auth.user]);
  useEffect(() => { renewal.start(); return () => renewal.pause(); }, [renewal]);
  const expire = useCallback(() => { renewal.stop(); return finish(); }, [renewal, finish]);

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
      if (!ending.current) setLast(latestUser.current ?? null);
      ending.current = true; renewal.stop();
      setEnded(true);
      setMessage('Keycloak non è raggiungibile oppure il login non è riuscito. Riprova.');
      navigationPending.current = false; setBusy(false);
    }
  }, [manager, renewal]);

  const logout = useCallback(async () => {
    if (navigationPending.current) return;
    navigationPending.current = true; ending.current = true; renewal.stop();
    const idToken = latestUser.current?.id_token;
    setEnded(true); setBusy(true);
    setMessage('Uscita in corso…');
    try {
      if (!idToken) throw new Error('Sessione locale assente');
      // Se la revoca non riesce si prosegue: chiudere la sessione rende inutilizzabile anche il refresh token.
      await manager.revokeTokens().catch(() => undefined);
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
  }, [manager, renewal]);

  const token = useCallback(() => renewal.token(), [renewal]);
  const renew = useCallback(() => renewal.renew(), [renewal]);
  const status: Session['status'] = auth.isLoading ? 'loading' : busy ? 'redirecting'
    : ended ? 'ended' : auth.user ? 'authenticated' : auth.error ? 'error' : 'anonymous';
  const session = useMemo<Session>(() => ({ status, user: ended ? last : auth.user,
    message: message || (auth.error ? 'Accesso non completato. Puoi riprovare.' : left && status === 'anonymous' ? afterLogout : ''),
    login, logout, expire, token, renewal: phase, renew }), [status, ended, last, left, auth.user, auth.error, message, login, logout, expire, token, phase, renew]);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
