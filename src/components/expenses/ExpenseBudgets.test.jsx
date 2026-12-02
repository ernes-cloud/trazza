/**
 * P1-4 UI presupuestos: importe en la moneda del límite + «≈» en la preferida,
 * «sin conversión» sin FX inventado, aviso de excluidos, •••• en privacidad,
 * reutilizando formatExpenseRowAmount (amountDisplay.js).
 *
 * onSave recibe mapa + moneda. La fila pendiente (sin pulsar «+») se incluye.
 * Eso se fija en collectBudgetSavePayload, exportado por ExpenseBudgets.jsx
 * (el diálogo es un portal: no se «clica» con renderToStaticMarkup / sin jsdom).
 *
 * Lista de monedas del selector: ALL_CURRENCIES de CurrencySelector.jsx
 * (ExpenseEntryDialog en c744f550 no tiene selector; la moneda del movimiento
 * la asigna ExpensesPage como preferredCurrency).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';
import { formatExpenseRowAmount } from '@/services/expenses/amountDisplay.js';
import { ALL_CURRENCIES } from '@/components/CurrencySelector.jsx';
import BudgetsCard from './ExpenseBudgets.jsx';

const es = loadMergedLocale('es');
const formatMoney = (v) => `€${Number(v).toFixed(2).replace('.', ',')}`;


/** Importe monetario formateado (p. ej. «90,00 USD», «81,00 €»), no «slate-100» ni «width: 90%». */
function htmlShowsFormattedMoney(html, amount, currency) {
  const body = Number(amount).toFixed(2).replace('.', ',');
  const text = String(html);
  const cur = String(currency || '').trim().toUpperCase();
  const tails = cur === 'EUR' ? ['€', 'EUR'] : cur === 'USD' ? ['USD', 'US$', '$'] : [cur];
  const heads = ['€', 'US$', '$'];
  const nbsp = String.fromCharCode(0xa0);
  for (const unit of tails) {
    if (text.includes(`${body} ${unit}`) || text.includes(`${body}${unit}`) || text.includes(body + nbsp + unit)) {
      return true;
    }
  }
  for (const sym of heads) {
    if (text.includes(`${sym}${body}`) || text.includes(`${sym} ${body}`) || text.includes(sym + nbsp + body)) return true;
  }
  return false;
}




const fx = { preferredCurrency: 'EUR', rates: { USD: 0.9 }, signed: false, getCurrencySymbol: undefined };

function rowAmount(amount, currency, rates = fx.rates) {
  return formatExpenseRowAmount(
    { amount, currency, type: 'expense' },
    { preferredCurrency: 'EUR', rates, signed: false },
  );
}

function renderCard(over = {}) {
  const statuses = over.statuses || [{
    category: 'groceries',
    limit: 100,
    spent: 90,
    pct: 90,
    currency: 'USD',
    notConvertible: false,
    excludedCount: 0,
  }];
  return renderToStaticMarkup(
    <BudgetsCard
      statuses={statuses}
      budgets={{ groceries: 100 }}
      budgetsCurrency="USD"
      preferredCurrency="EUR"
      rates={fx.rates}
      formatMoney={formatMoney}
      privacyMode={over.privacyMode || false}
      onSave={() => true}
    />,
  );
}

describe('P1-4 ExpenseBudgets — moneda del límite y amountDisplay', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es } },
    });
  });

  it('pinta gastado/límite en USD y la conversión etiquetada en EUR (no como €90,00 sueltos)', () => {
    const html = renderCard();
    const spent = rowAmount(90, 'USD');
    const limit = rowAmount(100, 'USD');
    expect(html).toContain(spent);
    expect(html).toContain(limit);
    expect(spent).toMatch(/USD/);
    expect(spent).toMatch(/≈/);
    expect(spent).toMatch(/€/);
    expect(html).not.toMatch(/€90,00/);
    expect(html).not.toMatch(/€100,00/);
  });

  it('sin tasa muestra «sin conversión» y no inventa € ni 0,92/1', () => {
    const html = renderCard({
      statuses: [{
        category: 'groceries', limit: 100, spent: 0, pct: 0,
        currency: 'USD', notConvertible: true, excludedCount: 1,
      }],
    });
    const limit = rowAmount(100, 'USD', {});
    expect(limit).toMatch(/sin conversión|no conversion/i);
    expect(html).toContain(limit);
    expect(html).not.toMatch(/0,92|0.92/);
    expect(html).not.toMatch(/€100,00/);
    expect(html).toMatch(/1/);
    expect(html).toMatch(/budgets_not_convertible|not_convertible|sin conversión|no convertible/i);
    // Barra: no se presenta como «dentro de límite» limpia si hay exclusiones.
    expect(html).not.toMatch(/budgets_over|SUPERADO/i);
  });

  it('en modo privacidad enmascara importes con ••••', () => {
    const painted = renderCard({ privacyMode: false });
    expect(htmlShowsFormattedMoney(painted, 90, 'USD'), 'el matcher debe casar si el importe se pinta').toBe(true);
    expect(htmlShowsFormattedMoney(painted, 100, 'USD')).toBe(true);
    expect(htmlShowsFormattedMoney(painted, 81, 'EUR')).toBe(true);
    expect(htmlShowsFormattedMoney('bg-slate-100 dark:bg-slate-900 style="width:90%"', 90, 'USD')).toBe(false);
    expect(htmlShowsFormattedMoney('bg-slate-100 dark:bg-slate-900 style="width:90%"', 100, 'USD')).toBe(false);

    const html = renderCard({ privacyMode: true });
    expect(html).toContain('••••');
    expect(htmlShowsFormattedMoney(html, 90, 'USD')).toBe(false);
    expect(htmlShowsFormattedMoney(html, 100, 'USD')).toBe(false);
    expect(htmlShowsFormattedMoney(html, 81, 'EUR')).toBe(false);
    expect(htmlShowsFormattedMoney(html, 90, 'EUR')).toBe(false);
  });

  it('collectBudgetSavePayload incluye la fila pendiente y devuelve mapa + moneda', async () => {
    const mod = await import('./ExpenseBudgets.jsx');
    expect(
      typeof mod.collectBudgetSavePayload,
      'ExpenseBudgets.jsx debe exportar collectBudgetSavePayload',
    ).toBe('function');
    const payload = mod.collectBudgetSavePayload({
      draft: { groceries: '80' },
      pendingCategory: 'transport',
      pendingAmount: '25,5',
      currency: 'USD',
    });
    expect(payload).toEqual({
      budgets: { groceries: 80, transport: 25.5 },
      currency: 'USD',
    });
    expect(ALL_CURRENCIES.some((c) => c.code === 'USD')).toBe(true);
    expect(ALL_CURRENCIES.some((c) => c.code === 'EUR')).toBe(true);
  });
});
