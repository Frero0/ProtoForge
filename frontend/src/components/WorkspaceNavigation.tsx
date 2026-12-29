import { matchPath, NavLink, useLocation } from 'react-router';
import type { Menu } from '../auth/oidc';
import { roleLabels } from '../design/roleLabels';
import active from '../design/assets/active.svg';
import brand from '../design/assets/brand.svg';
import chevron from '../design/assets/chevron.svg';
import lock from '../design/assets/lock.svg';
import diagnostics from '../design/assets/nav-diagnostics.svg';
import home from '../design/assets/nav-home.svg';
import jobs from '../design/assets/nav-jobs.svg';
import machine from '../design/assets/nav-machine.svg';
import { maintenancePath, stoppedMachinesPath } from '../routing';
import styles from './WorkspaceNavigation.module.css';

const links = [
  { to: '/', label: 'Inizio', icon: home },
  { to: '/commesse', label: 'Commesse', role: 'production', icon: jobs },
  { to: stoppedMachinesPath, label: 'Macchine ferme', role: 'production', icon: machine },
  { to: '/qualita', label: 'Qualità', role: 'quality' },
  { to: maintenancePath, label: 'Manutenzione', role: 'maintenance' },
  { to: '/diagnostica', label: 'Diagnostica', role: 'production', icon: diagnostics },
] as const;

function sectionLabel(menu: Menu) {
  const areas = Object.keys(roleLabels) as (keyof Menu)[];
  const visible = areas.filter(area => menu[area]);
  return visible.length === 1 ? roleLabels[visible[0]] : 'Area riservata';
}

export function WorkspaceNavigation({ menu }: { menu: Menu }) {
  const navigation = <nav aria-label="Navigazione principale" className={styles.nav}>
    {links.filter(link => !('role' in link) || menu[link.role]).map(link =>
      <NavLink key={link.to} to={link.to} end={link.to === '/'}>
        {'icon' in link && <img src={link.icon} alt="" />}
        {link.label}
        <img className={styles.active} src={active} alt="" />
      </NavLink>)}
  </nav>;
  return <aside className={styles.sidebar}>
    <NavLink to="/" className={styles.brand}><span><img src={brand} alt="" /></span>ProtoForge</NavLink>
    <div>
      <p className={styles.group}>{sectionLabel(menu)}</p>
      {navigation}
    </div>
    <div className={styles.reserved}><img src={lock} alt="" />Area riservata</div>
  </aside>;
}

export function WorkspaceLocation({ menu }: { menu: Menu }) {
  const { pathname } = useLocation();
  const link = links.find(item => matchPath({ path: item.to, end: item.to === '/' }, pathname));
  if (!link) return null;
  const area = 'role' in link ? roleLabels[link.role] : sectionLabel(menu);
  return <div className={styles.location}>
    {area !== link.label && <><span>{area}</span><img src={chevron} alt="" /></>}<strong>{link.label}</strong>
  </div>;
}
