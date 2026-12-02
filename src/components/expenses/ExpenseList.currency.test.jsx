import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';
import ExpenseList from './ExpenseList.jsx';

const es = loadMergedLocale('es');

const usdRow = {
  id: 'usd-1',
  type: 'expense',
  category: 'groceries',
  amount: 10,
  currency: 'USD',
  entry_date: '2026-07-10',
  recurrence: 'none',
};

function renderList({ rows = [usdRow], fxOpts = { preferredCurrency: 'EUR', rates: { USD: 0.9 } }, privacyMode = false } = {}) {
  return renderToStaticMarkup(
    <ExpenseList
      rows={rows}
      formatMoney={(v) => `€${v}`}
      fxOpts={fxOpts}
      privacyMode={privacyMode}
      onEdit={() => {}}
      onDelete={() => {}}
      emptyTitle="vacío"
      emptyHint=""
    />,
  );
}

describe('ExpenseList — importe en moneda original (P0-3 review)', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es } },
    });
  });

  it('una fila USD no se pinta con € en el importe original (sí la conversión a preferred)', () => {
    const html = renderList();
    expect(html).toContain('10,00 USD');
    expect(html).toContain('≈');
    expect(html).toContain('9,00 €');
    expect(html).not.toMatch(/€10,00/);
    expect(html).not.toMatch(/10,00 €/);
    expect(html).not.toContain('$10');
  });

  it('sin tipo de cambio usable muestra «sin conversión» y sigue sin pintar el original en €', () => {
    const html = renderList({ fxOpts: { preferredCurrency: 'EUR', rates: {} } });
    expect(html).toContain('10,00 USD');
    expect(html).toContain('sin conversión');
    expect(html).not.toContain('≈');
    expect(html).not.toMatch(/€10,00/);
    expect(html).not.toMatch(/10,00 €/);
  });

  it('en modo privacidad enmascara el importe absoluto', () => {
    const html = renderList({ privacyMode: true });
    expect(html).toContain('••••');
    expect(html).not.toContain('10,00');
    expect(html).not.toContain('9,00');
    expect(html).not.toContain('USD');
  });
});
