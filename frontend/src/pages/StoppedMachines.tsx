import { useCallback } from 'react';
import { readMachineStoppages } from '../api/machineStoppages';
import { useProductionApi } from '../api/useApi';
import { PageStatus } from '../components/PageStatus';
import { useReader } from '../reading/useReader';
import styles from './WorkOrders.module.css';
const never = () => false;
export function StoppedMachines() {
  const api = useProductionApi();
  const read = useCallback((signal: AbortSignal) => readMachineStoppages(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never });
  return <section className={styles.page}><h1>Macchine ferme</h1>
    <PageStatus reading={reading} service="Produzione" periodic busy={false} />
    {reading.data?.map(item => <article key={item.machineId} className={styles.group} aria-label={`Macchina ${item.machineId}`}><h2>{item.machineId} · {item.machineName}</h2></article>)}</section>;
}
