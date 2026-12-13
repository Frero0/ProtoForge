import { useLocation } from 'react-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { useSession } from './SessionContext';
import { SessionMessage } from '../components/SessionMessage';
export function RequireSession({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  const requested = useRef(false);
  useEffect(() => {
    if (session.status === 'anonymous' && !requested.current) {
      requested.current = true;
      void session.login(location.pathname);
    }
  }, [session.status, session.login, location.pathname]);
  if (session.status === 'authenticated') return children;
  return <SessionMessage />;
}
