import { useEffect, useRef, useState } from 'react';
import { useSession } from '../auth/SessionContext';
import type { RenewalResult } from '../auth/Renewal';
import { focusIfLost } from '../components/focus';
import lock from '../design/assets/lock.svg';
import shared from './Shared.module.css';
import styles from './Home.module.css';

const results: Record<RenewalResult | 'checking', string> = {
  checking: 'Controllo in corso…',
  renewed: 'Il tuo account non ha ancora un ruolo che apre le pagine di ProtoForge.',
  unavailable: 'Keycloak non risponde. Riprova fra poco.',
  ended: '',
};

export function WaitingForRole({ username }: { username?: string }) {
  const { renew } = useSession();
  const [result, setResult] = useState<keyof typeof results>();
  const box = useRef<HTMLElement>(null);
  useEffect(() => { focusIfLost(box.current); }, []);

  async function check() {
    setResult('checking');
    setResult(await renew());
  }

  return <div className={styles.waitingContainer}>
    <section ref={box} tabIndex={-1} className={styles.waiting} aria-labelledby="waiting-title">
      <div className={styles.waitingIcon}><img src={lock} alt="" /></div>
      <h1 id="waiting-title">In attesa di abilitazione</h1>
      <p>L’accesso è riuscito. Per aprire le aree di ProtoForge serve un ruolo abilitato.</p>
      <p>Comunica all’amministratore {username ? <>il nome utente <strong>{username}</strong></> : 'il nome utente mostrato in alto'}.
        Quando hai ricevuto l’abilitazione, controlla di nuovo.</p>
      <button className={shared.primary} onClick={() => void check()}>Controlla di nuovo</button>
      <div role="status">{result && results[result] && <p className={styles.waitingMessage}>{results[result]}</p>}</div>
    </section>
  </div>;
}
