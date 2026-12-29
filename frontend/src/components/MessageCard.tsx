import type { ReactNode } from 'react';
import lock from '../design/assets/lock.svg';
import home from '../pages/Home.module.css';
import styles from './MessageCard.module.css';
const signs = {
  waiting: <span className={styles.spinner} />,
  locked: <img src={lock} alt="" />,
  missing: <svg viewBox="0 0 18 18"><circle cx="8" cy="8" r="5" /><path d="M11.7 11.7 15 15M6.5 6.5l3 3M9.5 6.5l-3 3" /></svg>,
  failed: <svg viewBox="0 0 18 18"><path d="M9 3 15.75 14.75H2.25ZM9 7.25v3.5M9 12.75v.01" /></svg>,
};
/** Una pagina che ha solo un messaggio e un'azione: non trovata, ID non valido, accesso, errore. Non dipende da sessione o percorso. */
export function MessageCard({ sign, title, live, children }: { sign: keyof typeof signs; title: string; live?: 'polite'; children: ReactNode }) {
  return <div className={home.waitingContainer}><section className={`${home.waiting} ${styles.card}`} aria-live={live}>
    <div className={`${home.waitingIcon} ${styles.icon} ${sign === 'failed' ? styles.failed : ''}`} aria-hidden="true">{signs[sign]}</div>
    <h1>{title}</h1>{children}
  </section></div>;
}
