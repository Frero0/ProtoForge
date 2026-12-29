import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '../design/tokens.css';
import { NavLink, useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
import { displayIdentity, menuFor } from '../auth/oidc';
import logoutIcon from '../design/assets/logout.svg';
import { WorkspaceLocation, WorkspaceNavigation } from './WorkspaceNavigation';
import styles from './Layout.module.css';
import type { ReactNode } from 'react';

function initials(name: string) {
  const words = name.trim().split(/[\s._-]+/u).filter(Boolean);
  return [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map(word => word ? Array.from(word)[0] : '').join('').toLocaleUpperCase('it');
}

export function Layout({ children }: { children: ReactNode }) {
  const session = useSession();
  const { pathname } = useLocation();
  const identity = session.user ? displayIdentity(session.user.access_token, session.user.profile) : null;
  const menu = menuFor(session.user?.access_token);
  const productionHome = session.status === 'authenticated' && menu.production && pathname === '/';
  const skipLink = <a className={styles.skip} href="#contenuto">Vai al contenuto</a>;

  if (identity) return <div className={styles.workspace}>
    {skipLink}
    <WorkspaceNavigation menu={menu} sidebar />
    <div className={styles.workspaceBody}>
      <header className={styles.workspaceHeader}>
        <WorkspaceLocation menu={menu} />
        <div className={styles.workspaceAccount}>
          <span className={styles.avatar} aria-hidden="true">{initials(identity.name)}</span>
          <div className={styles.identity}><strong>{identity.name}</strong><small>{identity.role}</small></div>
          {session.status === 'authenticated' && <button className={styles.logout} onClick={() => void session.logout()}>
            <img src={logoutIcon} alt="" />Esci
          </button>}
        </div>
      </header>
      <main id="contenuto" className={productionHome ? styles.workspaceHome : styles.main} tabIndex={-1}>{children}</main>
    </div>
  </div>;

  return <div className={styles.app}>
    {skipLink}
    <header className={styles.header}>
      <NavLink className={styles.brand} to="/">ProtoForge<span>Laboratorio di produzione</span></NavLink>
      <WorkspaceNavigation menu={menu} />
    </header>
    <main id="contenuto" className={styles.main} tabIndex={-1}>{children}</main>
    <footer className={styles.footer}>{import.meta.env.DEV ? 'ProtoForge · Ambiente locale di sviluppo' : 'ProtoForge'}</footer>
  </div>;
}
