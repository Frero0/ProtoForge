import { useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
import styles from '../pages/WorkOrders.module.css';
export function ExpiryNotice({ expired, periodic }: { expired: boolean; periodic: boolean }) {
  const session = useSession(); const location = useLocation();
  if (!expired) return null;
  return <div role="alert" className={styles.warning}><h2>Sessione scaduta</h2>
    <p>{periodic ? 'Gli aggiornamenti automatici sono sospesi. ' : ''}I dati già letti restano visibili, ma possono non essere più attuali.</p>
    <p>Dopo l’accesso la pagina si ricarica: un modulo non ancora inviato va ricompilato.</p>
    <button onClick={() => void session.login(location.pathname)}>Accedi di nuovo</button></div>;
}
