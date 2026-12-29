import { useCallback } from 'react';
import { Link } from 'react-router';
import { readMachines } from '../api/maintenance';
import { useMaintenanceApi } from '../api/useApi';
import { Instant } from '../components/Instant';
import { PageStatus } from '../components/PageStatus';
import arrow from '../design/assets/arrow.svg';
import { machineStateLabels, reasonLabels, type MachineStatus } from '../maintenance/model';
import { useReader } from '../reading/useReader';
import { machinePath } from '../routing';
import { italian } from '../workOrders/presentation';
import shared from './Shared.module.css';
import styles from './Machines.module.css';
const never = () => false;
// Disegnati nella pagina: la configurazione pubblicata non ammette immagini incorporate nei CSS.
const marks = { AVAILABLE: 'M4.5 8.3 7 10.8l4.5-5.3', STOPPED: 'M6.2 5.2v5.6M9.8 5.2v5.6' };
/** Il collegamento è uno solo, sull'ID, e copre tutta la scheda. */
function MachineCard({ machine: { machineId, machineName, status, openStoppage } }: { machine: MachineStatus }) {
  const state = machineStateLabels[status];
  return <article className={`${shared.entry} ${openStoppage ? styles.stopped : styles.available}`} aria-label={`Macchina ${machineId}`}>
    {/* Lo stato fa parte del titolo per chi scorre i titoli con un lettore di schermo; a vista è l'etichetta accanto. */}
    <div className={`${shared.title} ${styles.title}`}><h2><Link to={machinePath(machineId)}>{machineId}</Link><span className={shared.hidden}> · {state}</span></h2><p>{machineName}</p></div>
    <p className={shared.badge} aria-hidden="true"><svg className={styles.mark} viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" /><path d={marks[status]} /></svg>{state}</p>
    <span className={shared.open} aria-hidden="true">Apri la macchina<img src={arrow} alt="" /></span>
    {openStoppage && <div className={styles.stoppage}><p>Fermo {openStoppage.number} · <strong>{reasonLabels[openStoppage.reason]}</strong> · dal <Instant value={openStoppage.stoppedAt} /></p><p className={styles.description}>{openStoppage.description}</p></div>}</article>;
}
export function Machines() {
  const api = useMaintenanceApi();
  const read = useCallback((signal: AbortSignal) => readMachines(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never }); const machines = reading.data;
  const stopped = machines?.filter(machine => machine.status === 'STOPPED').length ?? 0;
  return <div className={shared.page}><div className={shared.intro}><h1>Macchine</h1>
    <p>Apri una macchina per registrarne il fermo o il ripristino.</p></div>
    <div className={shared.overview}><div className={`${shared.reading} ${styles.reading}`}><PageStatus reading={reading} service="Manutenzione" busy={false} /></div>
      {machines && <p className={`${shared.about} ${shared.total}`}><strong>{italian(String(machines.length))} {machines.length === 1 ? 'macchina' : 'macchine'}</strong>, {stopped === 0 ? 'nessuna ferma' : `${italian(String(stopped))} ${stopped === 1 ? 'ferma' : 'ferme'}`}</p>}</div>
    {machines && <div className={shared.entries}>{machines.map(machine => <MachineCard key={machine.machineId} machine={machine} />)}</div>}
  </div>;
}
