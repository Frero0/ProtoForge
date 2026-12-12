import { Navigate, useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
import { returnPath } from '../auth/oidc';
import { SessionMessage } from '../components/SessionMessage';
export function Callback() {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'authenticated') return <Navigate to={returnPath(session.user?.state)} replace />;
  if (session.status === 'anonymous') return <section><h1>Accesso non completato</h1><p>Il collegamento di ritorno non contiene un accesso valido.</p><button onClick={() => void session.login(location.pathname)}>Riprova l’accesso</button></section>;
  return <SessionMessage />;
}
