/**
 * El flag de import bancario queda encendido. La rama apagada sigue
 * cubierta donde el flag se inyecta (ExpensesPage solo monta el diálogo
 * con BANK_IMPORT_ENABLED && …).
 */
import { describe, it, expect } from 'vitest';
import { BANK_IMPORT_ENABLED } from './featureFlags.js';

describe('featureFlags — BANK_IMPORT_ENABLED', () => {
  it('queda en true', () => {
    expect(BANK_IMPORT_ENABLED).toBe(true);
  });
});
