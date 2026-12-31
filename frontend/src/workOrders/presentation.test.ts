import { describe, expect, it } from 'vitest';
import { italian } from './presentation';

describe('quantità a schermo', () => {
  it.each([['20.000', '20'], ['1200.000', '1.200'], ['150.000', '150'], ['0.000', '0'],
    ['999999999999999.000', '999.999.999.999.999']])('%s: i decimali tutti zero non si mostrano', (received, shown) => {
    expect(italian(received)).toBe(shown);
  });
  // Quindici cifre intere con i decimali superano la precisione di un numero JavaScript.
  it.each([['2.500', '2,500'], ['0.125', '0,125'], ['10.050', '10,050'], ['0.001', '0,001'],
    ['999999999999999.123', '999.999.999.999.999,123'], ['999999999999999.100', '999.999.999.999.999,100']])(
    '%s: con un decimale diverso da zero si mostrano tutti e tre', (received, shown) => {
      expect(italian(received)).toBe(shown);
    });
  it.each([['20', '20'], ['1000', '1.000'], ['1234567', '1.234.567']])('%s: un conteggio senza decimali resta intero', (received, shown) => {
    expect(italian(received)).toBe(shown);
  });
});
