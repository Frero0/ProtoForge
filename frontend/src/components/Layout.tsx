import { NavLink } from 'react-router';
import { useSession } from '../auth/SessionContext';
import { displayIdentity, menuFor } from '../auth/oidc';
import { maintenancePath, stoppedMachinesPath } from '../routing';
import styles from './Layout.module.css';
import type { ReactNode } from 'react';
export function Layout({ children }: { children: ReactNode }) {
  const session = useSession();
  const identity = session.user ? displayIdentity(session.user.access_token, session.user.profile) : null;
  const menu = menuFor(session.user?.access_token);
  return <div className={styles.app}>
    <a className={styles.skip} href="#contenuto">Vai al contenuto</a>
    <header className={styles.header}>
      <NavLink className={styles.brand} to="/">ProtoForge<span>Laboratorio di produzione</span></NavLink>
      <nav aria-label="Navigazione principale"><NavLink to="/" end>Inizio</NavLink>
        {menu.production && <><NavLink to="/commesse">Commesse</NavLink><NavLink to={stoppedMachinesPath}>Macchine ferme</NavLink></>}
        {menu.quality && <NavLink to="/qualita">Qualità</NavLink>}{menu.maintenance && <NavLink to={maintenancePath}>Manutenzione</NavLink>}
        {menu.production && <NavLink to="/diagnostica">Diagnostica</NavLink>}</nav>
      {identity && <div className={styles.account}><span>{identity.name}<small>{identity.role}</small></span>
        {session.status === 'authenticated' && <button className={styles.secondary} onClick={() => void session.logout()}>Esci</button>}</div>}
    </header>
    <main id="contenuto" className={styles.main} tabIndex={-1}>{children}</main>
    <footer className={styles.footer}>{import.meta.env.DEV ? 'ProtoForge · Ambiente locale di sviluppo' : 'ProtoForge'}</footer>
  </div>;
}
