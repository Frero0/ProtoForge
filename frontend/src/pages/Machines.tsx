import { useCallback } from 'react';
import { Link } from 'react-router';
import { readMachines } from '../api/maintenance';
import { useMaintenanceApi } from '../api/useApi';
import { PageStatus } from '../components/PageStatus';
import { instant } from '../components/instants';
import { machineStateLabels, reasonLabels } from '../maintenance/model';
import { useReader } from '../reading/useReader';
import { machinePath } from '../routing';
import styles from './WorkOrders.module.css';
const never = () => false;
export function Machines() {
  const api = useMaintenanceApi();
  const read = useCallback((signal: AbortSignal) => readMachines(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never });
  return <section className={styles.page}><h1>Macchine</h1>
    <p>Apri una macchina per registrarne il fermo o il ripristino.</p>
    <PageStatus reading={reading} service="Manutenzione" periodic busy={false} />
    {reading.data?.map(({ machineId, machineName, status, openStoppage }) => <article key={machineId} className={styles.group} aria-label={`Macchina ${machineId}`}>
      <h2><Link to={machinePath(machineId)}>{machineId}</Link> · {machineStateLabels[status]}</h2><p>{machineName}</p>
      {openStoppage && <><p>Fermo {openStoppage.number} · {reasonLabels[openStoppage.reason]} · dal {instant(openStoppage.stoppedAt)}</p><p className={styles.verbatim}>{openStoppage.description}</p></>}</article>)}</section>;
}
