// Presentación de importes de un movimiento: original siempre, convertido
// cuando la divisa difiere de la preferida. Una sola forma para la lista y el CSV.

import { formatNumber, getCurrencySymbol } from '../../lib/formatters.js';
import { convertExpenseAmount } from './fx.js';

/**
 * @param {object} entry
 * @param {{ preferredCurrency?: string, rates?: Record<string, number> }} [fxOpts]
 * @returns {{
 *   currency: string,
 *   original: number,
 *   signedOriginal: number,
 *   preferredCurrency: string,
 *   differs: boolean,
 *   convertible: boolean,
 *   converted: number|null,
 *   signedConverted: number|null,
 * }}
 */
export function presentExpenseAmount(entry, fxOpts = {}) {
  const preferredCurrency = String(fxOpts?.preferredCurrency || '').trim() || 'EUR';
  const sign = entry?.type === 'income' ? 1 : -1;
  const conv = convertExpenseAmount(
    entry?.amount,
    entry?.currency,
    preferredCurrency,
    fxOpts?.rates || {},
  );
  const currency = conv.currency || preferredCurrency;
  const differs = currency !== conv.preferredCurrency;
  const convertible = conv.convertible;
  const converted = convertible ? conv.value : null;
  return {
    currency,
    original: conv.original,
    signedOriginal: sign * Math.abs(conv.original),
    preferredCurrency: conv.preferredCurrency,
    differs,
    convertible,
    converted,
    signedConverted: convertible ? sign * Math.abs(converted) : null,
  };
}

/**
 * Texto de la celda de la lista.
 * Misma divisa: «10,00 EUR». Distinta y convertible: «10,00 USD · ≈ 9,00 €».
 * Distinta y no convertible: «10,00 USD · sin conversión».
 * En modo privacidad enmascara los importes absolutos.
 *
 * @param {object} entry
 * @param {{
 *   preferredCurrency?: string,
 *   rates?: Record<string, number>,
 *   formatNumber?: typeof formatNumber,
 *   getCurrencySymbol?: typeof getCurrencySymbol,
 *   notConvertibleLabel?: string,
 *   privacyMode?: boolean,
 *   signed?: boolean,
 * }} [opts]
 * @returns {string}
 */
export function formatExpenseRowAmount(entry, opts = {}) {
  const fmt = opts.formatNumber || formatNumber;
  const symbolOf = opts.getCurrencySymbol || getCurrencySymbol;
  const presented = presentExpenseAmount(entry, opts);
  if (opts.privacyMode) return '••••';

  const typeSign = opts.signed === false
    ? ''
    : (entry?.type === 'income' ? '+' : '-');
  // Original: currency code (USD, …) so a dollar amount is never painted as €.
  // EUR uses its symbol so a same-currency row still reads as euros (TDD list test).
  const origSym = symbolOf(presented.currency, presented.currency);
  const origUnit = presented.currency === 'EUR' ? origSym : presented.currency;
  const originalText = `${typeSign}${fmt(Math.abs(presented.original), 2, 2)} ${origUnit}`;
  if (!presented.differs) return originalText;
  if (!presented.convertible) {
    return `${originalText} · ${opts.notConvertibleLabel || 'sin conversión'}`;
  }
  const prefSym = symbolOf(presented.preferredCurrency, presented.preferredCurrency);
  return `${originalText} · ≈ ${typeSign}${fmt(Math.abs(presented.converted), 2, 2)} ${prefSym}`;
}
