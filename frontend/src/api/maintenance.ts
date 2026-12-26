import type { ApiClient } from './client';
import { commandOptions } from './problems';
import { readValid, sendValid } from './reading';
import { isMachines, isStoppage, isStoppageHistory, isStoppageNumber, sameStoppage, type Stoppage, type StoppageReport } from '../maintenance/model';
import { isMachineId } from '../routing';
function stoppagesUrl(machineId: string) {
  if (!isMachineId(machineId)) throw new Error('ID non valido');
  return `/api/maintenance/machines/${machineId}/stoppages`;
}
function stoppageUrl(machineId: string, number: number) {
  if (!isStoppageNumber(number)) throw new Error('Numero non valido');
  return `${stoppagesUrl(machineId)}/${number}`;
}
export const readMachines = async (api: ApiClient, signal?: AbortSignal) => (await readValid('maintenance', api.get('/api/maintenance/machines', signal, { expectJson: true }), isMachines)).machines;
export const readHistory = (api: ApiClient, machineId: string, signal?: AbortSignal) =>
  readValid('maintenance', api.get(stoppagesUrl(machineId), signal, { expectJson: true }), data => isStoppageHistory(data, machineId));
/** 201 se registrato ora, quindi ancora aperto; 200 se era già registrato identico, anche se nel frattempo ripristinato. */
export const recordStoppage = (api: ApiClient, machineId: string, number: number, { reason, description }: StoppageReport) =>
  sendValid('maintenance', api.put(stoppageUrl(machineId, number), { reason, description }, undefined, commandOptions), [201, 200], (data, status): data is Stoppage =>
    isStoppage(data) && data.machineId === machineId && data.number === number && sameStoppage(data, { reason, description }) && (status === 200 || data.restoration === null));
export const recordRestoration = (api: ApiClient, machineId: string, number: number, workPerformed: string) =>
  sendValid('maintenance', api.put(`${stoppageUrl(machineId, number)}/restoration`, { workPerformed }, undefined, commandOptions), [201, 200], (data): data is Stoppage =>
    isStoppage(data) && data.machineId === machineId && data.number === number && data.restoration?.workPerformed === workPerformed);
