import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { readHistory } from '../api/maintenance';
import { useMaintenanceApi } from '../api/useApi';
import { RequireSession } from '../auth/RequireSession';
import { PageStatus } from '../components/PageStatus';
import { machineStateLabels } from '../maintenance/model';
import { useReader } from '../reading/useReader';
import { isMachineId, maintenancePath } from '../routing';
import { InvalidLink } from './InvalidLink';
import styles from './WorkOrders.module.css';
const never = () => false;
function MachineStoppages({ machineId }: { machineId: string }) {
  const api = useMaintenanceApi();
  const read = useCallback((signal: AbortSignal) => readHistory(api, machineId, signal), [api, machineId]);
  const reading = useReader({ read, periodic: true, finished: never }); const machine = reading.data;
  return <section className={styles.page}><h1>Macchina {machineId}</h1>
    <div className={styles.actions}><Link to={maintenancePath}>Tutte le macchine</Link></div>
    <PageStatus reading={reading} service="Manutenzione" periodic busy={false} />
    {machine && <p>{machine.machineName} · Stato: <strong>{machineStateLabels[machine.status]}</strong></p>}</section>;
}
export function MachinePage() {
  const { machineId } = useParams();
  if (!isMachineId(machineId)) return <InvalidLink to={maintenancePath} label="Torna alle macchine" />;
  return <RequireSession><MachineStoppages key={machineId} machineId={machineId} /></RequireSession>;
}
