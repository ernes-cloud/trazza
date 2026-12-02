/**
 * P1-1b — reglas de usuario sobre merchantRules.
 *
 * Contrato (firmas reales del módulo existente, extendidas):
 *   matchUserRule(rule, merchant, extra?) → boolean
 *     - compara texto normalizado (minúsculas, sin acentos, espacios colapsados)
 *     - match_type "contains" | "exact" sobre el patrón ya normalizado en cliente
 *     - el patrón es texto LITERAL, nunca new RegExp(pattern) ni flags de usuario
 *
 *   categorizeMerchant(merchant, intent, extra = '', userRules = [])
 *     - 4.º argumento opcional y aditivo: las llamadas de 2/3 args siguen iguales
 *     - solo reglas active === true y entry_type alineado con intent (expense/income)
 *     - las reglas de usuario van ANTES que las ~90 built-in (regex de ES)
 *     - prioridad entre reglas de usuario que coinciden, determinista:
 *         1) exact antes que contains
 *         2) patrón más largo
 *         3) más reciente (updated_at, y si empatan created_at)
 *
 *   collectUncategorizedMerchants(classified, userRules?) también respeta
 *   las reglas de usuario (un comercio cubierto no queda "pendiente").
 *
 * Fixtures sintéticos: «Comercio Alfa», «Café Alfa». Sin PII ni regex de usuario.
 */
import { describe, it, expect } from 'vitest';

const merchantPath = './merchantRules.js';
const { categorizeMerchant, collectUncategorizedMerchants, matchUserRule } = await import(merchantPath);

const rule = (over = {}) => ({
  id: '11111111-1111-4111-8111-111111111111',
  user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  entry_type: 'expense',
  match_type: 'contains',
  pattern: 'comercio alfa',
  category: 'leisure',
  active: true,
  created_at: '2026-11-01T10:00:00.000Z',
  updated_at: '2026-11-01T10:00:00.000Z',
  ...over,
});

describe('P1-1b matchUserRule — patrón literal, no regex de usuario', () => {
  it('exporta matchUserRule', () => {
    expect(typeof matchUserRule, 'falta export matchUserRule en merchantRules.js').toBe('function');
  });

  it('contains e exact sobre texto normalizado (acentos y mayúsculas)', () => {
    expect(matchUserRule(rule({ pattern: 'cafe alfa', match_type: 'contains' }), 'Café Alfa')).toBe(true);
    expect(matchUserRule(rule({ pattern: 'cafe alfa', match_type: 'exact' }), 'Café Alfa')).toBe(true);
    expect(matchUserRule(rule({ pattern: 'cafe alfa', match_type: 'exact' }), 'Café Alfa Extra')).toBe(false);
    expect(matchUserRule(rule({ pattern: 'comercio alfa', match_type: 'contains' }), 'Pago en Comercio Alfa S.L.')).toBe(true);
  });

  it('el patrón se trata como texto literal: metacaracteres no son regex', () => {
    // como regex, "comercio.*alfa" coincidiría con "Comercio-xyz-Alfa";
    // como literal, esa cadena no aparece en el haystack.
    expect(matchUserRule(rule({ pattern: 'comercio.*alfa', match_type: 'contains' }), 'Comercio-xyz-Alfa')).toBe(false);
    expect(matchUserRule(rule({ pattern: 'alfa$', match_type: 'contains' }), 'Comercio Alfa')).toBe(false);
    expect(matchUserRule(rule({ pattern: 'comercio.*alfa', match_type: 'contains' }), 'ticket comercio.*alfa 1')).toBe(true);
  });

  it('un patrón de aspecto ReDoS no se compila como regex y no cuelga', () => {
    const evil = '(a+)+$';
    const haystack = `${'a'.repeat(40)}comercio alfa`;
    const started = Date.now();
    const hit = matchUserRule(rule({ pattern: evil, match_type: 'contains' }), haystack);
    const elapsed = Date.now() - started;
    expect(hit, '"(a+)+$" es literal y no ancla el final de una ristra de aes').toBe(false);
    expect(elapsed, `matchUserRule no debe colgarse con un patrón ReDoS (tardó ${elapsed} ms)`).toBeLessThan(200);
    expect(matchUserRule(rule({ pattern: evil, match_type: 'contains' }), `x${evil}x`)).toBe(true);
  });
});

describe('P1-1b categorizeMerchant(..., userRules) — prioridad y fallback built-in', () => {
  it('la firma de 3 argumentos se conserva (Comercio Alfa sigue sin built-in)', () => {
    expect(categorizeMerchant('Comercio Alfa', 'expense', '')).toBeNull();
    expect(categorizeMerchant('Lidl', 'expense')).toBe('groceries');
  });

  it('una regla de usuario activa gana a las built-in y asigna su categoría', () => {
    expect(categorizeMerchant('Comercio Alfa', 'expense', '', [rule()])).toBe('leisure');
    // Lidl tiene built-in groceries; la regla de usuario manda.
    expect(categorizeMerchant(
      'Lidl',
      'expense',
      '',
      [rule({ pattern: 'lidl', category: 'health' })],
    )).toBe('health');
  });

  it('ignora reglas inactivas o de otro entry_type', () => {
    expect(categorizeMerchant('Comercio Alfa', 'expense', '', [rule({ active: false })])).toBeNull();
    expect(categorizeMerchant(
      'Comercio Alfa',
      'expense',
      '',
      [rule({ entry_type: 'income', category: 'salary' })],
    )).toBeNull();
  });

  it('prioridad determinista: exact > contains; luego patrón más largo; luego más reciente', () => {
    const olderContains = rule({
      id: 'aaaa1111-1111-4111-8111-111111111111',
      match_type: 'contains',
      pattern: 'comercio alfa centro',
      category: 'shopping',
      updated_at: '2026-10-01T00:00:00.000Z',
      created_at: '2026-10-01T00:00:00.000Z',
    });
    const exactShorter = rule({
      id: 'bbbb1111-1111-4111-8111-111111111111',
      match_type: 'exact',
      pattern: 'comercio alfa',
      category: 'leisure',
      updated_at: '2026-09-01T00:00:00.000Z',
      created_at: '2026-09-01T00:00:00.000Z',
    });
    // exact gana aunque el contains sea más largo y más reciente
    expect(categorizeMerchant('Comercio Alfa', 'expense', '', [olderContains, exactShorter])).toBe('leisure');

    const shortContains = rule({
      id: 'cccc1111-1111-4111-8111-111111111111',
      match_type: 'contains',
      pattern: 'alfa',
      category: 'other',
      updated_at: '2026-11-10T00:00:00.000Z',
    });
    const longContains = rule({
      id: 'dddd1111-1111-4111-8111-111111111111',
      match_type: 'contains',
      pattern: 'comercio alfa',
      category: 'travel',
      updated_at: '2026-11-01T00:00:00.000Z',
    });
    expect(categorizeMerchant('Pago Comercio Alfa', 'expense', '', [shortContains, longContains])).toBe('travel');

    const older = rule({
      id: 'eeee1111-1111-4111-8111-111111111111',
      pattern: 'comercio alfa',
      category: 'housing',
      updated_at: '2026-11-01T00:00:00.000Z',
      created_at: '2026-11-01T00:00:00.000Z',
    });
    const newer = rule({
      id: 'ffff1111-1111-4111-8111-111111111111',
      pattern: 'comercio alfa',
      category: 'education',
      updated_at: '2026-11-05T00:00:00.000Z',
      created_at: '2026-11-02T00:00:00.000Z',
    });
    expect(categorizeMerchant('Comercio Alfa', 'expense', '', [older, newer])).toBe('education');
  });

  it('collectUncategorizedMerchants no incluye un comercio cubierto por una regla de usuario', () => {
    const classified = [{
      movement: { merchant: 'Comercio Alfa', detail: '' },
      intent: 'expense',
    }];
    expect(collectUncategorizedMerchants(classified)).toEqual(['Comercio Alfa']);
    expect(collectUncategorizedMerchants(classified, [rule()])).toEqual([]);
  });
});
