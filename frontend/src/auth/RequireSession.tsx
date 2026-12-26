import { useLocation } from 'react-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { useSession } from './SessionContext';
import { useTokenExpiry } from './useTokenExpiry';
import { ExpiryNotice } from '../components/ExpiryNotice';
import { SessionMessage } from '../components/SessionMessage';
export function RequireSession({ children }: { children: ReactNode }) {
  const session = useSession();
  const { expired } = useTokenExpiry();
  const location = useLocation();
  const requested = useRef(false);
  const opened = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (session.status === 'anonymous' && !requested.current) {
      requested.current = true;
      void session.login(location.pathname);
    }
  }, [session.status, session.login, location.pathname]);
  if (session.status === 'authenticated') opened.current = location.pathname;
  // A sessione finita resta montata solo la pagina già aperta, con i suoi dati e il modulo; dopo l'uscita nessuna.
  if (session.status === 'authenticated' || (session.user && opened.current === location.pathname)) return <><ExpiryNotice expired={expired} />{children}</>;
  return <SessionMessage />;
}
