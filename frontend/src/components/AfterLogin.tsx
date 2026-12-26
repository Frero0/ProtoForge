import { useSession } from '../auth/SessionContext';
/** A sessione finita un esito incerto si chiarisce solo dopo l'accesso. */
export function AfterLogin() {
  return useSession().status === 'authenticated' ? null : <p>Dopo l’accesso controlla se risulta registrato prima di ripeterlo.</p>;
}
