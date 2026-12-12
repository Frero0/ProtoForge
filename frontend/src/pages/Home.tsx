import { Link, useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
export function Home() {
  const session = useSession();
  const location = useLocation();
  const busy = session.status === 'loading' || session.status === 'redirecting';
  return <section><h1>Il punto di partenza del laboratorio.</h1>
    <p>Accedi con il tuo account locale e verifica il collegamento al servizio di Produzione.</p>
    {session.message && <p role="status">{session.message}</p>}
    {session.status === 'authenticated' ? <Link className="button" to="/diagnostica">Apri la diagnostica</Link>
      : <button disabled={busy} onClick={() => void session.login(location.pathname)}>{busy ? 'Attendi…' : 'Accedi con Keycloak'}</button>}
  </section>;
}
