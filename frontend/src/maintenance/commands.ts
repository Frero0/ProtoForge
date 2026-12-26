import type { ApiClient } from '../api/client';
import { recordRestoration, recordStoppage } from '../api/maintenance';
import type { Command } from '../commands/CommandRun';
import { instant } from '../components/instants';
import { sameStoppage, withStoppage, type Stoppage, type StoppageHistory, type StoppageReport } from './model';
type MaintenanceCommand = Command<StoppageHistory, Stoppage>;
// Nessuna API conferma la ricezione: si dice solo che arriverà.
const delay = 'Produzione lo riceve con un breve ritardo.';
const numbered = (state: StoppageHistory, number: number): Stoppage | undefined => state.stoppages[number - 1];
const repeated = 'era già registrato con lo stesso contenuto.';
export function stoppageCommand(api: ApiClient, machineId: string, number: number, report: StoppageReport): MaintenanceCommand {
  const name = `fermo ${number} di ${machineId}`;
  return {
    name, problem: { number }, readBeforeRepeat: false,
    send: () => recordStoppage(api, machineId, number, report),
    // Vale anche se nel frattempo qualcuno lo ha ripristinato: il fermo inviato esiste.
    registered: state => { const saved = numbered(state, number); return saved && sameStoppage(saved, report) ? saved : undefined; },
    unchanged: state => state.nextStoppageNumber === number,
    apply: withStoppage,
    confirmation: ({ restoration }, replay) => `Il ${name} ${replay ? repeated : 'è registrato.'} ${restoration ? `Risulta già ripristinato il ${instant(restoration.restoredAt)}.` : delay}`,
  };
}
export function restorationCommand(api: ApiClient, machineId: string, number: number, workPerformed: string): MaintenanceCommand {
  const name = `ripristino del fermo ${number} di ${machineId}`;
  return {
    name, problem: { number }, readBeforeRepeat: false,
    send: () => recordRestoration(api, machineId, number, workPerformed),
    registered: state => { const saved = numbered(state, number); return saved?.restoration?.workPerformed === workPerformed ? saved : undefined; },
    unchanged: state => numbered(state, number)?.restoration === null,
    apply: withStoppage,
    confirmation: (_stoppage, replay) => `Il ${name} ${replay ? repeated : 'è registrato.'} ${delay}`,
  };
}
