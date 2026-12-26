import { useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
import styles from '../pages/WorkOrders.module.css';
export function ExpiryNotice({ expired }: { expired: boolean }) {
  const session = useSession(); const location = useLocation();
  // Un rinnovo ancora al primo tentativo dura un istante: non si annuncia.
  if (!expired || session.renewal === 'regular') return null;
  if (session.renewal === 'failing') return <div role="alert" className={styles.warning}><h2>Rinnovo della sessione in corso</h2>
    <p>Keycloak non risponde. Gli aggiornamenti sono sospesi; nuovo tentativo automatico.</p></div>;
  return <div role="alert" className={styles.warning}><h2>Sessione scaduta</h2>
    <p>I dati già letti restano visibili, ma possono non essere più attuali. Se stavi compilando un modulo, copia il testo: dopo l’accesso va ricompilato.</p>
    <button onClick={() => void session.login(location.pathname)}>Accedi di nuovo</button></div>;
}
