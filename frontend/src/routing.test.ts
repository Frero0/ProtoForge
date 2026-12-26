import { describe, expect, it } from 'vitest';
import { allowedReturnPath, isMachineId, isPieceId, lotPath, machinePath, outcomesPath, piecePath, planPath } from './routing';
const id = '1e230650-4da9-4c06-9647-f41fd5062001';
describe('percorsi di rientro delle nuove pagine', () => {
  it.each(['/', '/qualita', planPath(id), outcomesPath(id), lotPath(id), piecePath(id, 'PF-026-P020'), piecePath(id, 'PF-P1-P001'),
    piecePath(id, 'PF-MAX-P2147483647'), '/manutenzione', '/macchine-ferme', machinePath('MC-SAW-01'), machinePath('9'), machinePath('A'.repeat(32))])('ammette %s', path => expect(allowedReturnPath(path)).toBe(path));
  it.each(['/qualita/', '/qualita?x=1', '/qualita/commesse', '/qualita/commesse/UUID', `${lotPath(id)}/`, `${lotPath(id)}/pezzi`,
    piecePath('UUID', 'PF-026-P020'), piecePath(id, 'pf-026-p020'), piecePath(id, 'PF-026-P20'), piecePath(id, 'PF-026-P020\n'),
    piecePath(id, 'PF%2D026-P020'), piecePath(id, '..'), `${piecePath(id, 'PF-026-P020')}/extra`, `${planPath(id)}/1`,
    planPath('UUID'), outcomesPath(`${id}\n`), `https://external.invalid${planPath(id)}`, `//external.invalid${lotPath(id)}`, undefined, {},
    '/manutenzione/', '/manutenzione?x=1', '/manutenzione/macchine', '/manutenzione/macchine/', machinePath('mc-saw-01'), machinePath('MC-SAW-01\n'), machinePath('MC%2DSAW-01'), machinePath('..'), machinePath('-MC'),
    machinePath('A'.repeat(33)), `${machinePath('MC-SAW-01')}/fermi`, '/macchine-ferme/', '/macchine-ferme/MC-SAW-01', `https://external.invalid${machinePath('MC-SAW-01')}`])(
    'riporta alla pagina iniziale da %j', path => expect(allowedReturnPath(path)).toBe('/'));
  it('controlla la forma dell’ID della macchina secondo il contratto, senza conoscere l’anagrafica', () => {
    for (const known of ['MC-SAW-01', 'MC-SAW-99', '0', 'A'.repeat(32)]) expect(isMachineId(known)).toBe(true);
    for (const wrong of ['', 'mc-saw-01', '-A', 'MC_01', 'MC 01', 'MC-SAW-01\n', 'A'.repeat(33), 1, undefined]) expect(isMachineId(wrong)).toBe(false);
  });
  it('controlla la forma dell’ID del pezzo secondo il contratto', () => {
    expect(isPieceId(`${'A'.repeat(32)}-P2147483647`)).toBe(true); expect(isPieceId(`${'A'.repeat(33)}-P001`)).toBe(false);
    expect(isPieceId('PF-026-P01')).toBe(false); expect(isPieceId('PF-026-P01234567890')).toBe(false); expect(isPieceId(20)).toBe(false);
  });
});
