import type { MachineState } from '../maintenance/model';
import styles from './MachineMark.module.css';

// Disegnati nella pagina: la configurazione pubblicata non ammette immagini incorporate nei CSS.
const marks: Record<MachineState, string> = { AVAILABLE: 'M4.5 8.3 7 10.8l4.5-5.3', STOPPED: 'M6.2 5.2v5.6M9.8 5.2v5.6' };
export const machineTones: Record<MachineState, string> = { AVAILABLE: styles.available, STOPPED: styles.stopped };
export function MachineMark({ state }: { state: MachineState }) {
  return <svg className={`${styles.mark} ${machineTones[state]}`} viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" /><path d={marks[state]} /></svg>;
}
