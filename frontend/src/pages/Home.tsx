import { Link, useLocation } from 'react-router';
import { menuFor } from '../auth/oidc';
import { useSession } from '../auth/SessionContext';
import { maintenancePath, stoppedMachinesPath } from '../routing';
import styles from './WorkOrders.module.css';
export function Home() {
  const session = useSession();
  const location = useLocation();
  const busy = session.status === 'loading' || session.status === 'redirecting';
  const menu = menuFor(session.user?.access_token);
  return <section><h1>Il punto di partenza del laboratorio.</h1>
    <p>{session.status === 'authenticated' ? 'Scegli da dove cominciare.' : 'Accedi con il tuo account locale per seguire commesse, lavorazioni, verifiche e fermi delle macchine.'}</p>
    {session.message && <p role="status">{session.message}</p>}
    {session.status === 'authenticated' ? <div className={styles.actions}>
      {menu.production && <Link className="button" to="/commesse">Apri le commesse</Link>}
      {menu.production && <Link className="button" to={stoppedMachinesPath}>Apri le macchine ferme</Link>}
      {menu.quality && <Link className="button" to="/qualita">Apri i lotti da verificare</Link>}
      {menu.maintenance && <Link className="button" to={maintenancePath}>Apri la manutenzione</Link>}
      {menu.production && <Link to="/diagnostica">Apri la diagnostica</Link>}</div>
      : <button disabled={busy} onClick={() => void session.login(location.pathname)}>{busy ? 'Attendi…' : 'Accedi con Keycloak'}</button>}
  </section>;
}
