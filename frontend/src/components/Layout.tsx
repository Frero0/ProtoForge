import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '../design/tokens.css';
import { matchPath, NavLink, useLocation } from 'react-router';
import { useSession } from '../auth/SessionContext';
import { displayIdentity, menuFor } from '../auth/oidc';
import logoutIcon from '../design/assets/logout.svg';
import brand from '../design/assets/brand.svg';
import { WorkspaceLocation, WorkspaceNavigation } from './WorkspaceNavigation';
import styles from './Layout.module.css';
import type { ReactNode } from 'react';

function initials(name: string) {
  const words = name.trim().split(/[\s._-]+/u).filter(Boolean);
  return [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map(word => word ? Array.from(word)[0] : '').join('').toLocaleUpperCase('it');
}

// Pagine già ridisegnate: usano tutta l'area di lavoro invece del riquadro comune.
// Ogni parametro vale un solo segmento.
const fullWidthPages = ['/commesse', '/commesse/nuova', '/commesse/:orderId', '/commesse/:orderId/riserve/:requestId',
  '/commesse/:orderId/lavorazioni', '/commesse/:orderId/esiti', '/qualita', '/qualita/commesse/:orderId', '/qualita/commesse/:orderId/pezzi/:pieceId', '/manutenzione', '/manutenzione/macchine/:machineId', '/macchine-ferme', '/diagnostica'];
export function Layout({ children }: { children: ReactNode }) {
  const session = useSession();
  const { pathname } = useLocation();
  const user = session.status === 'authenticated' ? session.user : null;
  const account = user && { identity: displayIdentity(user.access_token, user.profile), menu: menuFor(user.access_token) };
  const homeStyle = account ? styles.workspaceHome : styles.publicMain;
  const mainStyle = pathname === '/' ? homeStyle : account && fullWidthPages.some(path => matchPath(path, pathname)) ? styles.workspaceHome : styles.main;

  return <div className={account ? styles.workspace : styles.publicApp}>
    <a className={styles.skip} href="#contenuto">Vai al contenuto</a>
    {account && <WorkspaceNavigation menu={account.menu} />}
    <div className={styles.workspaceBody}>
      {account ? <header className={styles.workspaceHeader}>
        <WorkspaceLocation menu={account.menu} />
        <div className={styles.workspaceAccount}>
          <span className={styles.avatar} aria-hidden="true">{initials(account.identity.name)}</span>
          <div className={styles.identity}><strong>{account.identity.name}</strong><small>{account.identity.role}</small></div>
          <button className={styles.logout} onClick={() => void session.logout()}>
            <img src={logoutIcon} alt="" />Esci
          </button>
        </div>
      </header> : <header className={styles.publicHeader}>
        <NavLink className={styles.publicBrand} to="/"><span><img src={brand} alt="" /></span>ProtoForge</NavLink>
      </header>}
      <main id="contenuto" className={mainStyle} tabIndex={-1}>{children}</main>
    </div>
  </div>;
}
