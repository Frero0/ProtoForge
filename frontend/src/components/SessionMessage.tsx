import { useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
import shared from '../pages/Shared.module.css';
import { MessageCard } from './MessageCard';
export function SessionMessage() {
  const session = useSession();
  const location = useLocation();
  const waiting = session.status === 'loading' || session.status === 'redirecting' || session.status === 'anonymous';
  return <MessageCard live="polite" sign={waiting ? 'waiting' : session.status === 'error' ? 'failed' : 'locked'} title={waiting ? 'Accesso in corso' : 'Accedi a ProtoForge'}>
    <p>{session.message || (waiting ? 'Attendi il completamento dell’accesso…' : 'Usa il tuo account per continuare.')}</p>
    {!waiting && <button className={shared.primary} onClick={() => void session.login(location.pathname)}>Accedi di nuovo</button>}
  </MessageCard>;
}
