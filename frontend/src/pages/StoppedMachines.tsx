import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { readMachineStoppages } from '../api/machineStoppages';
import { useProductionApi } from '../api/useApi';
import { Instant } from '../components/Instant';
import { MachineMark, machineTones } from '../components/MachineMark';
import { PageStatus } from '../components/PageStatus';
import arrow from '../design/assets/arrow.svg';
import { reasonText, type AffectedOperation, type MachineStoppage } from '../machineStoppages/model';
import { follow, type Followed } from '../machineStoppages/returned';
import { useReader } from '../reading/useReader';
import { planPath } from '../routing';
import { replanState } from '../workPlanning/replan';
import { italian } from '../workOrders/presentation';
import shared from './Shared.module.css';
import styles from './StoppedMachines.module.css';
const never = () => false;
const named = ({ operationCode, sequence, workOrderCode }: AffectedOperation) => `${operationCode} (lavorazione ${sequence}) di ${workOrderCode}`;
function Affected({ operation }: { operation: AffectedOperation }) {
  const { alternativeMachines, operationCode, operatorId, sequence, workOrderId, workOrderCode } = operation; const waiting = alternativeMachines.length === 0;
  return <div className={styles.affected}>
    <div className={styles.head}><h3>Lavorazione coinvolta</h3><p className={waiting ? styles.waiting : styles.replan}>{waiting ? 'In attesa' : 'Da ripianificare'}</p></div>
    <div className={styles.facts}><dl><div><dt>Commessa</dt><dd>{workOrderCode}</dd></div><div><dt>Lavorazione</dt><dd>{sequence} · {operationCode}</dd></div><div><dt>Operatore</dt><dd>{operatorId}</dd></div></dl>
      <Link className={`${shared.primary} ${styles.plan}`} to={planPath(workOrderId)}>Apri il piano di {workOrderCode}<img src={arrow} alt="" /></Link></div>
    <div className={styles.alternatives}><h4>Macchine alternative</h4>
      {waiting ? <p>Nessuna macchina compatibile è libera. Macchina, operatore e riserva materiali restano impegnati finché la macchina torna in servizio o un’altra si libera.</p>
        : <><p>Alternative compatibili, disponibili e libere. La scelta apre il piano già compilato, senza inviare nulla.</p>
          {/* Aspetto delle risorse come in Lavorazioni. L'ID è già scritto accanto: nel collegamento resta per chi lo ascolta. */}
          <ul aria-label={`Alternative per ${operationCode} di ${workOrderCode}`}>{alternativeMachines.map(({ machineId, machineName }) => <li key={machineId}>
            <span><strong>{machineId}</strong> {machineName} <span className={styles.available}><MachineMark state="AVAILABLE" />Disponibile</span></span>
            <Link className={shared.secondary} to={planPath(workOrderId)} state={replanState(operation, machineId)}>Scegli <span className={shared.hidden}>{machineId}</span></Link></li>)}</ul></>}</div></div>;
}
/** L'assegnazione può essere cambiata fra le due letture: si dice solo ciò che risultava all'ultima. */
function Returned({ item: { machineId, affectedOperation }, onClose }: { item: MachineStoppage; onClose: () => void }) {
  return <div role="status" className={`${styles.returned} ${machineTones.AVAILABLE}`}><h2><MachineMark state="AVAILABLE" />{machineId} è tornata in servizio</h2>
    {affectedOperation ? <><p>All’ultima lettura era coinvolta {named(affectedOperation)}. Se nessuno l’ha cambiata, la sua assegnazione torna valida. Nulla riparte da solo.</p>
      <p className={styles.check}><Link className={shared.secondary} to={planPath(affectedOperation.workOrderId)}>Controlla il piano di {affectedOperation.workOrderCode}</Link></p></> : <p>All’ultima lettura nessuna lavorazione era coinvolta. Nulla riparte da solo.</p>}
    <button className={shared.secondary} onClick={onClose}>Chiudi l’avviso di {machineId}</button></div>;
}
export function StoppedMachines() {
  const api = useProductionApi(); const title = useRef<HTMLHeadingElement>(null);
  const read = useCallback((signal: AbortSignal) => readMachineStoppages(api, signal), [api]);
  const reading = useReader({ read, periodic: true, finished: never }); const items = reading.data;
  const [followed, setFollowed] = useState<Followed>({ returned: [] });
  // Dopo un errore `data` resta quello dell'ultima lettura riuscita: il confronto non parte.
  if (items && items !== followed.items) setFollowed(follow(followed, items));
  return <div className={shared.page}><div className={shared.intro}><h1 ref={title} tabIndex={-1}>Macchine ferme</h1>
    <p>Fermi ricevuti da Manutenzione. La lavorazione coinvolta resta assegnata finché non decidi tu, dal piano.</p></div>
    <div className={shared.overview}><div className={`${shared.reading} ${shared.loading}`}><PageStatus reading={reading} service="Produzione" busy={false} /></div>
      {items && items.length > 0 && <p className={`${shared.about} ${shared.total}`}><strong>{italian(String(items.length))} {items.length === 1 ? 'macchina ferma' : 'macchine ferme'}</strong>{items.length > 1 && ', dal fermo meno recente'}</p>}</div>
    {followed.returned.map(item => <Returned key={item.machineId} item={item} onClose={() => {
      setFollowed(state => ({ ...state, returned: state.returned.filter(other => other.machineId !== item.machineId) })); title.current?.focus(); }} />)}
    {items?.length === 0 && <p className={shared.empty}>Nessuna macchina ferma, per quanto Produzione ha ricevuto finora.</p>}
    {items && items.length > 0 && <div className={shared.entries}>{items.map(({ machineId, machineName, reason, stoppedAt, affectedOperation }) => <article key={machineId} className={`${styles.stoppage} ${machineTones.STOPPED}`} aria-label={`Macchina ${machineId}`}>
      <div className={styles.machine}><h2>{machineId}</h2><p className={styles.state}><MachineMark state="STOPPED" />Ferma</p><p>{machineName}</p>
        <p className={styles.since}><strong>{reasonText(reason)}</strong> · dal <Instant value={stoppedAt} /></p></div>
      {affectedOperation ? <Affected operation={affectedOperation} /> : <p className={styles.none}>Nessuna lavorazione coinvolta.</p>}</article>)}</div>}</div>;
}
