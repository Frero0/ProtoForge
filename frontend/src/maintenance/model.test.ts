import { describe, expect, it } from 'vitest';
import { maintenanceData } from '../test/plant';
import { isMachines, isMachineStatus, isRestorationReport, isStoppage, isStoppageHistory, isStoppageNumber, isStoppageReport, textProblem, type Stoppage, type StoppageHistory } from './model';
import { isMachineId } from '../routing';
const example = <T,>(name: string) => structuredClone(maintenanceData.examples[name]) as T;
const valid: Record<string, (value: unknown) => boolean> = { StoppageCommand: isStoppageReport, RestorationCommand: isRestorationReport, StoppageNumber: isStoppageNumber, MachineId: isMachineId,
  MachineStatus: isMachineStatus, Stoppage: isStoppage, StoppageHistory: value => isStoppageHistory(value, 'MC-SAW-01'), Machines: isMachines };
describe('risposte e comandi di Manutenzione', () => {
  it.each([['stoppageCommand', 'StoppageCommand'], ['plannedCommand', 'StoppageCommand'], ['restorationCommand', 'RestorationCommand'], ['stoppageOpen', 'Stoppage'], ['stoppageRestored', 'Stoppage'],
    ['machinesInitial', 'Machines'], ['machinesWithStoppage', 'Machines'], ['historyRestored', 'StoppageHistory'], ['historySecondOpen', 'StoppageHistory']])('accetta %s', (name, schema) => expect(valid[schema](example(name))).toBe(true));
  it('accetta uno storico vuoto, solo per la sua macchina', () => { expect(isStoppageHistory(example('historyEmpty'), 'MC-DRL-01')).toBe(true); expect(isStoppageHistory(example('historyEmpty'), 'MC-SAW-01')).toBe(false); });
  // I controesempi di Problem sono in api/problems.test.ts; ogni altro schema deve avere qui il proprio controllo.
  it.each([...maintenanceData.validationCounterexamples, ...maintenanceData.semanticCounterexamples].filter(item => item.schema !== 'Problem'))('rifiuta $id ($schema)', item => {
    expect(valid[item.schema!], item.schema).toBeDefined(); expect(valid[item.schema!](item.value)).toBe(false);
  });
  it('confronta gli istanti oltre i millisecondi: un ripristino nello stesso istante è ammesso', () => {
    const at = (stoppedAt: string, restoredAt: string) => { const value = example<Stoppage>('stoppageRestored'); return isStoppage({ ...value, stoppedAt, restoration: { ...value.restoration!, restoredAt } }); };
    expect(at('2026-12-28T08:15:00.0002Z', '2026-12-28T08:15:00.000200Z')).toBe(true); expect(at('2026-12-28T08:15:00.0002Z', '2026-12-28T08:15:00.000199Z')).toBe(false); expect(at('2026-12-28T08:15:00.1Z', '2026-12-28T08:15:00Z')).toBe(false);
  });
  it('rifiuta macchine ripetute, un elenco vuoto e campi estranei', () => {
    const { machines } = example<{ machines: object[] }>('machinesInitial'); expect(isMachines({ machines: [...machines, machines[0]] })).toBe(false); expect(isMachines({ machines: [] })).toBe(false);
    expect(isStoppageHistory({ ...example<StoppageHistory>('historyRestored'), extra: 1 }, 'MC-SAW-01')).toBe(false);
  });
});
describe('testi di fermo e ripristino', () => {
  it.each([['', 'missing'], [' \t\r\n', 'blank'], ['a'.repeat(501), 'long'], ['🔩'.repeat(501), 'long'], ['a\0b', 'unstorable'], ['a\ud83d', 'unstorable'], ['\udd29a', 'unstorable']])('%j si ferma: %s', (value, problem) => expect(textProblem(value)).toBe(problem));
  it.each(['a', 'a'.repeat(500), '🔩'.repeat(500), '  a\n', '\u00a0', '\u2003', '\ufeff', '\u200b'])('%j è ammesso come nel contratto', value => expect(textProblem(value)).toBeUndefined());
});
