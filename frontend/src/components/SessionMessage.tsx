import { useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
export function SessionMessage() {
  const session = useSession();
  const location = useLocation();
  const waiting = session.status === 'loading' || session.status === 'redirecting' || session.status === 'anonymous';
  return <section aria-live="polite">
    <h1>{waiting ? 'Accesso in corso' : 'Accedi a ProtoForge'}</h1>
    <p>{session.message || (waiting ? 'Attendi il completamento dell’accesso…' : 'Usa il tuo account locale per continuare.')}</p>
    {!waiting && <button onClick={() => void session.login(location.pathname)}>Accedi di nuovo</button>}
  </section>;
}
