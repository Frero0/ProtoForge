import { Navigate, useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
import { returnPath } from '../auth/oidc';
import { MessageCard } from '../components/MessageCard';
import { SessionMessage } from '../components/SessionMessage';
import shared from './Shared.module.css';
export function Callback() {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'authenticated') return <Navigate to={returnPath(session.user?.state)} replace />;
  if (session.status === 'anonymous') return <MessageCard sign="failed" title="Accesso non completato"><p>Il collegamento di ritorno non contiene un accesso valido.</p><button className={shared.primary} onClick={() => void session.login(location.pathname)}>Riprova l’accesso</button></MessageCard>;
  return <SessionMessage />;
}
