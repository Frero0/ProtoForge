import { createContext, useContext } from 'react';
import type { User } from 'oidc-client-ts';
import type { RenewalPhase, RenewalResult } from './Renewal';
export interface Session {
  status: 'loading' | 'anonymous' | 'authenticated' | 'ended' | 'error' | 'redirecting';
  /** A sessione finita resta l'ultima persona entrata; dopo l'uscita non c'è più nessuno. */
  user: User | null | undefined;
  message: string;
  login: (path: string) => Promise<void>;
  logout: () => Promise<void>;
  expire: () => Promise<void>;
  /** Con il token scaduto e un rinnovo in corso ne attende l'esito. */
  token: () => string | undefined | Promise<string | undefined>;
  renewal: RenewalPhase;
  /** Rinnova subito; se un rinnovo è già in corso ne attende l'esito. */
  renew: () => Promise<RenewalResult>;
}
export const sessionEnded = 'Sessione terminata. Accedi di nuovo per continuare.';
export const SessionContext = createContext<Session | null>(null);
export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Sessione non inizializzata');
  return session;
}
