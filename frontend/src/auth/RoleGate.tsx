import { useLocation } from 'react-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { useSession } from './SessionContext';
import { opensPages } from './oidc';
import { focusIfLost } from '../components/focus';
import { WaitingForRole } from '../pages/WaitingForRole';
/** Chi è entrato senza un ruolo che apre pagine vede solo l'attesa, a qualunque indirizzo. È un'informazione: autorizza il servizio. */
export function RoleGate({ children }: { children: ReactNode }) {
  const { status, user } = useSession(); const { pathname } = useLocation();
  // Il ritorno dal login si completa prima: porta alla pagina di partenza.
  const waiting = status === 'authenticated' && !!user && !opensPages(user.access_token) && pathname !== '/auth/callback';
  const before = useRef(waiting);
  useEffect(() => {
    if (before.current && !waiting) focusIfLost(document.getElementById('contenuto'));
    before.current = waiting;
  }, [waiting]);
  return waiting ? <WaitingForRole username={user.profile.preferred_username} /> : children;
}
