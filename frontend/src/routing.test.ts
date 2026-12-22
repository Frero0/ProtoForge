import { describe, expect, it } from 'vitest';
import { allowedReturnPath, isPieceId, lotPath, outcomesPath, piecePath, planPath } from './routing';
const id = '1e230650-4da9-4c06-9647-f41fd5062001';
describe('percorsi di rientro delle nuove pagine', () => {
  it.each(['/', '/qualita', planPath(id), outcomesPath(id), lotPath(id), piecePath(id, 'PF-026-P020'), piecePath(id, 'PF-P1-P001'),
    piecePath(id, 'PF-MAX-P2147483647')])('ammette %s', path => expect(allowedReturnPath(path)).toBe(path));
  it.each(['/qualita/', '/qualita?x=1', '/qualita/commesse', '/qualita/commesse/UUID', `${lotPath(id)}/`, `${lotPath(id)}/pezzi`,
    piecePath('UUID', 'PF-026-P020'), piecePath(id, 'pf-026-p020'), piecePath(id, 'PF-026-P20'), piecePath(id, 'PF-026-P020\n'),
    piecePath(id, 'PF%2D026-P020'), piecePath(id, '..'), `${piecePath(id, 'PF-026-P020')}/extra`, `${planPath(id)}/1`,
    planPath('UUID'), outcomesPath(`${id}\n`), `https://external.invalid${planPath(id)}`, `//external.invalid${lotPath(id)}`, undefined, {}])(
    'riporta alla pagina iniziale da %j', path => expect(allowedReturnPath(path)).toBe('/'));
  it('controlla la forma dell’ID del pezzo secondo il contratto', () => {
    expect(isPieceId(`${'A'.repeat(32)}-P2147483647`)).toBe(true); expect(isPieceId(`${'A'.repeat(33)}-P001`)).toBe(false);
    expect(isPieceId('PF-026-P01')).toBe(false); expect(isPieceId('PF-026-P01234567890')).toBe(false); expect(isPieceId(20)).toBe(false);
  });
});
