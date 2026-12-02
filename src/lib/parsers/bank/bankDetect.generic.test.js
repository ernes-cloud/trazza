/**
 * P1-1a — un CSV genérico no es BBVA ni Revolut: detectBankStatement
 * devuelve null y el diálogo debe pasar al paso de mapeo.
 * Los parsers BBVA/Revolut no se tocan (siguen verdes en sus propios tests).
 */
import { describe, it, expect } from 'vitest';
import { detectBankStatement } from './bankDetect.js';

const GENERIC_ES = [
  'Fecha;Importe;Concepto;Divisa',
  '15/03/2026;-12,50;Comercio Alfa;EUR',
].join('\n');

describe('P1-1a detectBankStatement — CSV genérico', () => {
  it('devuelve null para un CSV genérico (no BBVA/Revolut)', () => {
    // Hoy parseBbva acepta cabeceras genéricas (Fecha/Importe/Concepto).
    // Debe anclarse a columnas distintivas para no tragar un CSV genérico.

    expect(detectBankStatement(GENERIC_ES)).toBeNull();
  });
});
