import { createContext, useContext } from 'react';
import type { User } from 'oidc-client-ts';
export interface Session {
  status: 'loading' | 'anonymous' | 'authenticated' | 'ended' | 'error' | 'redirecting';
  user: User | null | undefined;
  message: string;
  login: (path: string) => Promise<void>;
  logout: () => Promise<void>;
  expire: () => Promise<void>;
  token: () => string | undefined;
}
export const SessionContext = createContext<Session | null>(null);
export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Sessione non inizializzata');
  return session;
}
