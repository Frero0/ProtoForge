import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { readMachineStoppages } from '../api/machineStoppages';
import { useProductionApi } from '../api/useApi';
import { PageStatus } from '../components/PageStatus';
import { instant } from '../components/instants';
import { reasonText, type AffectedOperation, type MachineStoppage } from '../machineStoppages/model';
import { follow, type Followed } from '../machineStoppages/returned';
import { useReader } from '../reading/useReader';
import { planPath } from '../routing';
import { replanState } from '../workPlanning/replan';
import styles from './WorkOrders.module.css';
const never = () => false;
const named = ({ operationCode, sequence, workOrderCode }: AffectedOperation) => `${operationCode} (lavorazione ${sequence}) di ${workOrderCode}`;
function Affected({ operation }: { operation: AffectedOperation }) {
  const { alternativeMachines, operatorId, workOrderId, workOrderCode } = operation; const waiting = alternativeMachines.length === 0;
  return <><p><strong>{waiting ? 'In attesa' : 'Da ripianificare'}</strong>: {named(operation)}, operatore {operatorId}.</p>
    {waiting ? <p>Nessuna macchina compatibile è libera. Macchina, operatore e riserva materiali restano impegnati finché la macchina torna in servizio o un’altra si libera.</p>
      : <><p>Alternative compatibili, disponibili e libere. La scelta apre il piano già compilato, senza inviare nulla.</p>
        <ul className={styles.list} aria-label={`Alternative per ${operation.operationCode} di ${workOrderCode}`}>{alternativeMachines.map(({ machineId, machineName }) => <li key={machineId}>
          <Link to={planPath(workOrderId)} state={replanState(operation, machineId)}>Scegli {machineId}</Link> {machineName}</li>)}</ul></>}
    <p><Link to={planPath(workOrderId)}>Apri il piano di {workOrderCode}</Link></p></>;
}
/** L'assegnazione può essere cambiata fra le due letture: si dice solo ciò che risultava all'ultima. */
function Returned({ item: { machineId, affectedOperation }, onClose }: { item: MachineStoppage; onClose: () => void }) {
  return <div role="status" className={styles.success}><h2>{machineId} è tornata in servizio</h2>
    {affectedOperation ? <><p>All’ultima lettura era coinvolta {named(affectedOperation)}. Se nessuno l’ha cambiata, la sua assegnazione torna valida. Nulla riparte da solo.</p>
      <p><Link to={planPath(affectedOperation.workOrderId)}>Controlla il piano di {affectedOperation.workOrderCode}</Link></p></> : <p>All’ultima lettura nessuna lavorazione era coinvolta. Nulla riparte da solo.</p>}
    <button className={styles.quiet} onClick={onClose}>Chiudi l’avviso di {machineId}</button></div>;
}
export function StoppedMachines() {
  const api = useProductionApi(); const title = useRef<HTMLHeadingElement>(null);
  const read = useCallback((signal: AbortSignal) => readMachineStoppages(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never }); const items = reading.data;
  const [followed, setFollowed] = useState<Followed>({ returned: [] });
  // Dopo un errore `data` resta quello dell'ultima lettura riuscita: il confronto non parte.
  if (items && items !== followed.items) setFollowed(follow(followed, items));
  return <section className={styles.page}><h1 ref={title} tabIndex={-1}>Macchine ferme</h1>
    <p>Fermi ricevuti da Manutenzione. La lavorazione coinvolta resta assegnata finché non decidi tu, dal piano.</p>
    <PageStatus reading={reading} service="Produzione" periodic busy={false} />
    {followed.returned.map(item => <Returned key={item.machineId} item={item} onClose={() => {
      setFollowed(state => ({ ...state, returned: state.returned.filter(other => other.machineId !== item.machineId) })); title.current?.focus(); }} />)}
    {items?.length === 0 && <p>Nessuna macchina ferma, per quanto Produzione ha ricevuto finora.</p>}
    {items?.map(({ machineId, machineName, reason, stoppedAt, affectedOperation }) => <article key={machineId} className={styles.group} aria-label={`Macchina ${machineId}`}>
      <h2>{machineId} · {machineName}</h2><p>{reasonText(reason)} · dal {instant(stoppedAt)}</p>
      {affectedOperation ? <Affected operation={affectedOperation} /> : <p>Nessuna lavorazione coinvolta.</p>}</article>)}</section>;
}
