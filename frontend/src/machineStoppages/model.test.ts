import { describe, expect, it } from 'vitest';
import { stoppagesData } from '../test/plant';
import { isAffectedOperation, isMachineStoppage, isMachineStoppages, reasonText, type MachineStoppage } from './model';
const example = (name: string) => structuredClone(stoppagesData.examples[name]) as { machineStoppages: MachineStoppage[] };
const valid: Record<string, (value: unknown) => boolean> = { MachineStoppage: isMachineStoppage, AffectedOperation: isAffectedOperation, MachineStoppages: isMachineStoppages };
// La pagina non legge l'anagrafica: compatibilità delle alternative e nome non si possono confrontare.
const unverifiable = ['incompatible-alternative', 'name-differs'];
describe('risposta delle macchine ferme', () => {
  it.each(['noStoppages', 'stoppedWithAlternatives', 'stoppedWithoutAlternatives'])('accetta %s', name => expect(isMachineStoppages(example(name))).toBe(true));
  const counterexamples = [...stoppagesData.validationCounterexamples, ...stoppagesData.semanticCounterexamples];
  it.each(counterexamples.filter(item => !unverifiable.includes(item.id)))('rifiuta $id ($schema)', item => expect(valid[item.schema!](item.value)).toBe(false));
  it('le sole eccezioni sono le due regole sull’anagrafica', () => {
    expect(counterexamples.filter(item => valid[item.schema!](item.value)).map(item => item.id).sort()).toEqual([...unverifiable].sort());
  });
  it('ordina per istante, decimali compresi, poi per ID', () => {
    const [item] = example('stoppedWithoutAlternatives').machineStoppages; const at = (a: [string, string], b: [string, string]) => isMachineStoppages({ machineStoppages: [a, b].map(([machineId, stoppedAt]) => ({ ...item, machineId, stoppedAt })) });
    expect(at(['B', '2026-12-28T07:00:00.0001Z'], ['A', '2026-12-28T07:00:00.000200Z'])).toBe(true); expect(at(['B', '2026-12-28T07:00:00.1Z'], ['A', '2026-12-28T07:00:00Z'])).toBe(false);
    expect(at(['A', '2026-12-28T07:00:00.10Z'], ['B', '2026-12-28T07:00:00.1Z'])).toBe(true); expect(at(['B', '2026-12-28T07:00:00Z'], ['A', '2026-12-28T07:00:00Z'])).toBe(false);
  });
  it('mostra il motivo con parole note e lascia com’è uno sconosciuto', () => { expect(reasonText('BREAKDOWN')).toBe('Guasto'); expect(reasonText('POWER_CUT')).toBe('POWER_CUT'); expect(reasonText('constructor')).toBe('constructor'); });
});
