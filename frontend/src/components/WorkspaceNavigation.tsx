import { useEffect, useRef } from 'react';
import { Link, matchRoutes, NavLink, useLocation, type Params } from 'react-router';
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
import { homePath, isMachineId, isOrderId, isPieceId, lotPath, maintenancePath, orderPath, stoppedMachinesPath } from '../routing';
import { focusIfLost } from './focus';
import styles from './WorkspaceNavigation.module.css';

const links = [
  { to: '/', label: 'Inizio', icon: home },
  { to: '/commesse', label: 'Commesse', role: 'production', icon: jobs },
  { to: stoppedMachinesPath, label: 'Macchine ferme', role: 'production', icon: machine },
  { to: '/qualita', label: 'Qualità', role: 'quality' },
  { to: maintenancePath, label: 'Manutenzione', role: 'maintenance' },
  { to: '/diagnostica', label: 'Diagnostica', role: 'production', icon: diagnostics },
] as const;

const areasOf = (menu: Menu) => (Object.keys(roleLabels) as (keyof Menu)[]).filter(area => menu[area]);

function sectionLabel(menu: Menu) {
  const visible = areasOf(menu);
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

interface Step { label: string; to?: string; valid?: boolean }
const order = (id = ''): Step => ({ label: 'Dettaglio commessa', to: orderPath(id), valid: isOrderId(id) });
const lot = (id = ''): Step => ({ label: 'Lotto', to: lotPath(id), valid: isOrderId(id) });
/** Le pagine sotto le voci del menu, con gli stessi indirizzi e controlli di App. */
const pages: [string, (ids: Params) => Step[]][] = [
  ['/commesse/nuova', () => [{ label: 'Nuova commessa' }]],
  ['/commesse/:orderId', ids => [order(ids.orderId)]],
  ['/commesse/:orderId/lavorazioni', ids => [order(ids.orderId), { label: 'Lavorazioni' }]],
  ['/commesse/:orderId/esiti', ids => [order(ids.orderId), { label: 'Esiti e rilavorazioni' }]],
  ['/commesse/:orderId/riserve/:requestId', ids => [order(ids.orderId), { label: 'Riserva materiali', valid: isOrderId(ids.requestId) }]],
  ['/qualita/commesse/:orderId', ids => [lot(ids.orderId)]],
  ['/qualita/commesse/:orderId/pezzi/:pieceId', ids => [lot(ids.orderId), { label: `Pezzo ${ids.pieceId}`, valid: isPieceId(ids.pieceId) }]],
  ['/manutenzione/macchine/:machineId', ids => [{ label: `Macchina ${ids.machineId}`, valid: isMachineId(ids.machineId) }]],
];
const sections = links.filter(link => link.to !== '/');
/** Voci, pagine e indirizzi sconosciuti sotto una voce: sceglie matchRoutes, con la precedenza e la decodifica del router. */
const places = [
  ...links.map(link => ({ path: link.to as string, link, stepsFor: (): Step[] => [] })),
  ...pages.map(([path, stepsFor]) => ({ path, link: sections.find(({ to }) => path.startsWith(`${to}/`))!, stepsFor })),
  ...sections.map(link => ({ path: `${link.to}/*`, link, stepsFor: (): Step[] => [{ label: 'Pagina non trovata' }] })),
];

/** Il percorso si ferma al primo identificativo non valido, come la pagina: nessun collegamento lo contiene. */
function untilWrong(steps: Step[]): Step[] {
  const wrong = steps.findIndex(step => step.valid === false);
  return wrong < 0 ? steps : [...steps.slice(0, wrong), { label: 'ID non valido' }];
}

function locationSteps(menu: Menu, pathname: string): Step[] {
  const found = matchRoutes(places, pathname)?.[0];
  if (!found) return [];
  const { link, stepsFor } = found.route;
  const areas = areasOf(menu);
  const role = 'role' in link ? link.role : undefined;
  const area = role ? roleLabels[role] : sectionLabel(menu);
  // Un'area non ha una pagina propria: è la pagina iniziale solo per chi ha quell'unico ruolo.
  const steps: Step[] = area === link.label ? [] : [{ label: area, to: role && areas.length === 1 && areas[0] === role ? homePath : undefined }];
  steps.push({ label: link.label, to: link.to });
  // Senza ruoli, a qualunque indirizzo si vede l'attesa: il percorso non nomina la pagina che non si apre.
  if (areas.length) steps.push(...untilWrong(stepsFor(found.params)));
  // Le pagine di un'area che il menu non propone restano testo.
  return !role || menu[role] ? steps : steps.map(({ label }) => ({ label }));
}

export function WorkspaceLocation({ menu }: { menu: Menu }) {
  const { pathname } = useLocation();
  const followed = useRef(false);
  // Il collegamento usato diventa testo: chi naviga da tastiera riparte dal contenuto.
  useEffect(() => {
    if (followed.current) focusIfLost(document.getElementById('contenuto'));
    followed.current = false;
  }, [pathname]);
  const steps = locationSteps(menu, pathname);
  if (!steps.length) return null;
  return <nav className={styles.location} aria-label="Percorso"><ol>
    {steps.map(({ label, to }, index) => <li key={index}>
      {index === steps.length - 1 ? <strong aria-current="page">{label}</strong>
        : to ? <Link to={to} onClick={() => { followed.current = true; }}>{label}</Link> : <span>{label}</span>}
      {index < steps.length - 1 && <img src={chevron} alt="" />}
    </li>)}
  </ol></nav>;
}
