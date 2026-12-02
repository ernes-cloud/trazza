/**
 * P1-4 SavingsGoalsCard: objetivo, apartado y saldo en la moneda de la meta
 * (formatExpenseRowAmount / amountDisplay.js). Privacidad: ••••.
 * preferredCurrency solo aparece en la línea «≈».
 */
import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';
import { formatExpenseRowAmount } from '@/services/expenses/amountDisplay.js';
import SavingsGoalsCard from './SavingsGoalsCard.jsx';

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




function money(amount, currency, rates, privacyMode = false) {
  return formatExpenseRowAmount(
    { amount, currency, type: 'expense' },
    { preferredCurrency: 'EUR', rates, signed: false, privacyMode },
  );
}

const goal = {
  id: 'g1',
  name: 'Viaje a Japón',
  currency: 'USD',
  target_amount: 100,
  allocated_amount: 80,
  target_date: '2027-06-01',
  progress: {
    currency: 'USD',
    allocated: 80,
    balance: 80,
    assigned: 80,
    spent: 0,
    saved: 80,
    target: 100,
    remaining: 20,
    pct: 80,
    reached: false,
    completed: false,
    expired: false,
    closed: false,
    released: 0,
    overspent: 0,
    monthsLeft: 12,
    neededPerMonth: 20 / 12,
    hasTarget: true,
    hasDeadline: true,
    isOpen: false,
  },
};

describe('P1-4 SavingsGoalsCard — importes en moneda de la meta', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es } },
    });
  });

  it('muestra objetivo y saldo en USD con ≈ en EUR, no como €80,00', () => {
    const html = renderToStaticMarkup(
      <SavingsGoalsCard
        goals={[goal]}
        availableToAllocate={0}
        formatMoney={formatMoney}
        preferredCurrency="EUR"
        rates={{ USD: 0.9 }}
        privacyMode={false}
        onAdd={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onAllocate={() => {}}
        onToggleComplete={() => {}}
      />,
    );
    const allocated = money(80, 'USD', { USD: 0.9 });
    const target = money(100, 'USD', { USD: 0.9 });
    expect(allocated).toMatch(/USD/);
    expect(allocated).toMatch(/≈/);
    expect(html).toContain(allocated);
    expect(html).toContain(target);
    expect(html).not.toMatch(/€80,00/);
    expect(html).not.toMatch(/€100,00/);
  });

  it('en modo privacidad enmascara los importes de la meta con ••••', () => {
    const html = renderToStaticMarkup(
      <SavingsGoalsCard
        goals={[goal]}
        availableToAllocate={0}
        formatMoney={formatMoney}
        preferredCurrency="EUR"
        rates={{ USD: 0.9 }}
        privacyMode
        onAdd={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onAllocate={() => {}}
        onToggleComplete={() => {}}
      />,
    );
    const painted = renderToStaticMarkup(
      <SavingsGoalsCard
        goals={[goal]}
        availableToAllocate={0}
        formatMoney={formatMoney}
        preferredCurrency="EUR"
        rates={{ USD: 0.9 }}
        privacyMode={false}
        onAdd={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onAllocate={() => {}}
        onToggleComplete={() => {}}
      />,
    );
    expect(htmlShowsFormattedMoney(painted, 80, 'USD'), 'el matcher debe casar si el importe se pinta').toBe(true);
    expect(htmlShowsFormattedMoney(painted, 100, 'USD')).toBe(true);
    expect(htmlShowsFormattedMoney(painted, 72, 'EUR')).toBe(true);
    expect(htmlShowsFormattedMoney('bg-slate-100 dark:bg-slate-900 style="width:80%"', 80, 'USD')).toBe(false);
    expect(htmlShowsFormattedMoney('bg-slate-100 dark:bg-slate-900 style="width:100%"', 100, 'USD')).toBe(false);

    expect(html).toContain('••••');
    expect(htmlShowsFormattedMoney(html, 80, 'USD')).toBe(false);
    expect(htmlShowsFormattedMoney(html, 100, 'USD')).toBe(false);
    expect(htmlShowsFormattedMoney(html, 72, 'EUR')).toBe(false);
    expect(htmlShowsFormattedMoney(html, 80, 'EUR')).toBe(false);
  });
});
