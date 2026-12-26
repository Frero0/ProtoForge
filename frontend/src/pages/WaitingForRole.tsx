import { useEffect, useRef, useState } from 'react';
import { useSession } from '../auth/SessionContext';
import type { RenewalResult } from '../auth/Renewal';
import { focusIfLost } from '../components/focus';
import styles from './WorkOrders.module.css';
const results: Record<RenewalResult | 'checking', string> = {
  checking: 'Controllo in corso…',
  renewed: 'Il tuo account non ha ancora un ruolo che apre le pagine di ProtoForge.',
  unavailable: 'Keycloak non risponde. Riprova fra poco.', ended: '',
};
export function WaitingForRole({ username }: { username?: string }) {
  const { renew } = useSession(); const [result, setResult] = useState<keyof typeof results>();
  const box = useRef<HTMLElement>(null);
  useEffect(() => { focusIfLost(box.current); }, []);
  // Se il ruolo è arrivato, questa pagina lascia il posto a quella richiesta.
  async function check() { setResult('checking'); setResult(await renew()); }
  return <section ref={box} tabIndex={-1} className={styles.page} aria-labelledby="waiting-title"><h1 id="waiting-title">In attesa di abilitazione</h1>
    <p>L’accesso è riuscito, ma il tuo account non ha ancora un ruolo che apre le pagine di ProtoForge. Comunica all’amministratore il nome utente <strong>{username ?? 'mostrato in alto'}</strong>. Quando il ruolo è assegnato, usa Controlla di nuovo.</p>
    <div role="status">{result && <p>{results[result]}</p>}</div>
    <div className={styles.actions}><button onClick={() => void check()}>Controlla di nuovo</button></div>
  </section>;
}
