import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { sessionEnded, useSession } from '../auth/SessionContext';
import { focusIfLost } from './focus';
import shared from '../pages/Shared.module.css';
import styles from './ExpiryNotice.module.css';
/** Avviso sopra la pagina, che resta com'è: rinnovo non riuscito oppure sessione finita. */
export function ExpiryNotice({ expired }: { expired: boolean }) {
  const session = useSession(); const location = useLocation(); const box = useRef<HTMLDivElement>(null);
  const live = session.status === 'authenticated';
  // Un rinnovo ancora al primo tentativo dura un istante: non si annuncia.
  const notice = !live ? 'ended' : !expired || session.renewal === 'regular' ? undefined : session.renewal === 'failing' ? 'renewing' : 'ended';
  useEffect(() => { if (notice) focusIfLost(box.current); }, [notice]);
  if (!notice) return null;
  if (notice === 'renewing') return <div key="renewing" ref={box} tabIndex={-1} role="alert" className={styles.notice}><div><h2>Rinnovo della sessione in corso</h2>
    <p>Keycloak non risponde. Gli aggiornamenti sono sospesi; nuovo tentativo automatico.</p></div></div>;
  const busy = session.status === 'redirecting';
  return <div key="ended" ref={box} tabIndex={-1} role="alert" className={styles.notice}><div><h2>Sessione scaduta</h2>
    <p>I dati già letti restano visibili, ma possono non essere più attuali. Se stavi compilando un modulo, copia il testo: dopo l’accesso va ricompilato.</p>
    {session.message && session.message !== sessionEnded && <p>{session.message}</p>}</div>
    <button className={shared.primary} disabled={busy} onClick={() => void session.login(location.pathname)}>{busy ? 'Attendi…' : 'Accedi di nuovo'}</button></div>;
}
