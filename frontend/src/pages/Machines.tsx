import { useCallback } from 'react';
import { Link } from 'react-router';
import { readMachines } from '../api/maintenance';
import { useMaintenanceApi } from '../api/useApi';
import { PageStatus } from '../components/PageStatus';
import { machineStateLabels } from '../maintenance/model';
import { useReader } from '../reading/useReader';
import { machinePath } from '../routing';
import styles from './WorkOrders.module.css';
const never = () => false;
export function Machines() {
  const api = useMaintenanceApi();
  const read = useCallback((signal: AbortSignal) => readMachines(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never });
  return <section className={styles.page}><h1>Macchine</h1>
    <PageStatus reading={reading} service="Manutenzione" periodic busy={false} />
    {reading.data?.map(machine => <article key={machine.machineId} className={styles.group} aria-label={`Macchina ${machine.machineId}`}>
      <h2><Link to={machinePath(machine.machineId)}>{machine.machineId}</Link> · {machineStateLabels[machine.status]}</h2></article>)}</section>;
}
