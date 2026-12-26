import { describe, expect, it } from 'vitest';
import { PF026, PFD005, Plant, planning } from '../test/plant';
import { isWorkOperation, isWorkPlan, isWorkResources, withOperation, type WorkOperation, type WorkPlan, type WorkResources } from './model';
import { machineChoice, operatorChoice } from './resources';
const example = <T,>(name: string) => structuredClone(planning.examples[name]) as T;
describe('risposte del piano e delle risorse', () => {
  it.each([['planInitial', PF026], ['planAfterFirstOperation', PF026], ['planNotReserved', PFD005]])('accetta %s, solo per la sua commessa', (name, id) => {
    expect(isWorkPlan(example(name), id)).toBe(true); expect(isWorkPlan(example(name), id.toUpperCase())).toBe(true);
    expect(isWorkPlan(example(name), '00000000-0000-0000-0000-000000000001')).toBe(false);
  });
  it.each(['operationAssigned', 'operationReassigned', 'operationCompleted'])('accetta %s', name => expect(isWorkOperation(example(name))).toBe(true));
  it.each(['resourcesInitial', 'resourcesWithAssignment'])('accetta %s', name => expect(isWorkResources(example(name))).toBe(true));
  it.each(planning.validationCounterexamples.filter(item => item.schema === 'WorkOperation'))('rifiuta $id', item => expect(isWorkOperation(item.value)).toBe(false));
  it.each(planning.semanticCounterexamples)('rifiuta l’incoerenza $id', item => {
    const value = item.value as { operations?: unknown; workOrderId?: string };
    expect(value.operations ? isWorkPlan(value, value.workOrderId ?? PF026) : isWorkOperation(value)).toBe(false);
  });
  it('rifiuta campi estranei, sequenze disordinate e una lavorazione successiva già assegnata', () => {
    const plan = example<WorkPlan>('planInitial'); const assigned = example<WorkOperation>('operationAssigned');
    expect(isWorkPlan({ ...plan, extra: 1 }, PF026)).toBe(false); expect(isWorkPlan({ ...plan, operations: [...plan.operations].reverse() }, PF026)).toBe(false);
    expect(isWorkPlan({ ...plan, operations: [plan.operations[0], { ...assigned, sequence: 2, code: 'DRILL' }] }, PF026)).toBe(false);
    expect(isWorkPlan({ ...plan, nextSequence: 2 }, PF026)).toBe(false); expect(isWorkPlan({ ...plan, operations: [] }, PF026)).toBe(false);
  });
  it('rifiuta una versione int64 che JavaScript non rappresenta esattamente', () => {
    const body = (version: string) => JSON.parse(JSON.stringify(example('operationAssigned')).replaceAll(/"(version|operationVersion)":1/g, `"$1":${version}`));
    expect(isWorkOperation(body('9007199254740991'))).toBe(true);
    for (const version of ['9007199254740992', '9007199254740993', '9223372036854775807', '1.5']) expect(isWorkOperation(body(version))).toBe(false);
  });
  it('rifiuta risorse in cui macchina e operatore impegnati non corrispondono', () => {
    const resources = example<WorkResources>('resourcesWithAssignment');
    expect(isWorkResources({ ...resources, operators: resources.operators.map(item => ({ ...item, currentAssignment: null })) })).toBe(false);
    expect(isWorkResources({ ...resources, machines: [...resources.machines, resources.machines[0]] })).toBe(false);
    expect(isWorkResources({ ...resources, machines: [{ ...resources.machines[0], operationCodes: ['CUT', 'CUT'] }] })).toBe(false);
  });
  it('il piano aggiornato con la risposta di un comando resta coerente', () => {
    const plan = withOperation(example<WorkPlan>('planInitial'), example('operationCompleted')); expect(plan.nextSequence).toBe(2); expect(isWorkPlan(plan, PF026)).toBe(true);
  });
});
describe('gruppi di macchine e operatori', () => {
  const plant = new Plant(); plant.stop('MC-CNC-02'); plant.assign(PFD005, 1, { machineId: 'MC-CNC-01', operatorId: 'OP-05' });
  const { machines, operators } = plant.resources() as WorkResources; const work = { orderId: PF026, sequence: 1, code: 'CUT' };
  it('per CUT divide le macchine con il motivo e non ne nasconde nessuna', () => {
    expect(machines.map(item => machineChoice(item, work)).map(({ id, group, reason }) => [id, group, reason])).toEqual([
      ['MC-SAW-01', 'available', 'disponibile'], ['MC-SAW-02', 'available', 'disponibile'], ['MC-DRL-01', 'unsuitable', 'non esegue CUT'],
      ['MC-CNC-01', 'busy', 'in uso per PF-DEMO-005, lavorazione 1'], ['MC-CNC-02', 'unsuitable', 'non esegue CUT; ferma']]);
  });
  it('per DRILL la macchina ferma è fra quelle ferme; gli operatori seguono la qualifica', () => {
    expect(machineChoice(machines[4], { ...work, sequence: 2, code: 'DRILL' })).toMatchObject({ group: 'busy', reason: 'ferma' });
    expect(operators.map(item => operatorChoice(item, work).group)).toEqual(['available', 'available', 'unsuitable', 'unsuitable', 'busy']);
  });
  it('la risorsa già assegnata a questa lavorazione resta disponibile', () => {
    const mill = { orderId: PFD005.toUpperCase(), sequence: 1, code: 'MILL' };
    expect(machineChoice(machines[3], mill)).toMatchObject({ group: 'available', reason: 'già assegnata a questa lavorazione' });
    expect(operatorChoice(operators[4], mill)).toMatchObject({ group: 'available', reason: 'già assegnato a questa lavorazione' });
  });
});
