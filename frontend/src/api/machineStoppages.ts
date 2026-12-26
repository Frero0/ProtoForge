import type { ApiClient } from './client';
import { readValid } from './reading';
import { isMachineStoppages } from '../machineStoppages/model';
export const readMachineStoppages = async (api: ApiClient, signal?: AbortSignal) =>
  (await readValid('stoppages', api.get('/api/production/machine-stoppages', signal, { expectJson: true }), isMachineStoppages)).machineStoppages;
