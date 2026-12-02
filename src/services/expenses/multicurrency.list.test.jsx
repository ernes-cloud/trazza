/**
 * P0-3 lista: ExpenseList debe pintar el importe de cada fila con su moneda
 * original y, si hay conversión a preferredCurrency, etiquetarla — como ya
 * hace el CSV (`Importe original` / `Moneda original` / `Importe convertido`).
 *
 * Hoy formatMoney de la página (ExpensesPage, getCurrencySymbol(preferredCurrency)
 * + formatNumber) se aplica a row.amount sin la moneda de la fila: 10 USD
 * aparece como «€10,00» junto a un neto del día ya convertido.
 *
 * Render: el mismo patrón que NotFoundPage.test.jsx / BrokerGuidePage.test.jsx
 * (`renderToStaticMarkup` + vitest). El árbol no incluye @testing-library ni
 * jsdom (se retiraron del lock); añadirlos haría fallar el test por entorno.
 * Las aserciones van sobre el texto de cada <li>, no sobre clases ni selectores
 * frágiles. El formatMoney que se pasa es el de la página (símbolo de
 * preferredCurrency), que es como se monta ExpenseList en producción.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';
import { formatNumber, getCurrencySymbol } from '@/lib/formatters';
import ExpenseList from '@/components/expenses/ExpenseList.jsx';

const es = loadMergedLocale('es');

const PREFERRED = 'EUR';
const RATES = { USD: 0.9 };
const FX = { preferredCurrency: PREFERRED, rates: RATES };

const NOTE_USD = 'cafe-usd-10';
const NOTE_EUR = 'pan-eur-10';

const entry = (over = {}) => ({
  id: over.id || 'e1',
  type: 'expense',
  category: 'groceries',
  amount: 10,
  currency: 'EUR',
  entry_date: '2026-06-10',
  recurrence: 'none',
  recurring_source_id: null,
  source_month: null,
  notes: '',
  ...over,
});

/** Igual que `money` en ExpensesPage.jsx (privacy off): siempre el símbolo preferido. */
function pageMoney(v, decimals = 2) {
  const sym = getCurrencySymbol(PREFERRED);
  return `${sym}${formatNumber(v, decimals, decimals)}`;
}

function renderList(rows, fxOpts = FX) {
  return renderToStaticMarkup(
    <ExpenseList
      rows={rows}
      formatMoney={pageMoney}
      fxOpts={fxOpts}
      onEdit={() => {}}
      onDelete={() => {}}
      emptyTitle="vacio"
      emptyHint=""
    />,
  );
}

function rowMarkup(html, note) {
  const items = [...html.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/g)].map((m) => m[0]);
  const hit = items.find((item) => item.includes(note));
  expect(hit, `no se encontró la fila de ExpenseList con la nota «${note}»`).toBeTruthy();
  return hit;
}

function visibleText(markup) {
  return String(markup || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&amp;nbsp;/gi, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 10 USD en el formato real del componente (Intl, $ o código USD). */
function showsOriginalUsd10(text) {
  const t = String(text).replace(/\u00a0/g, ' ');
  return /(?:\$|US\$|USD)\s*10(?:[.,]00)?|\b10(?:[.,]00)?\s*(?:\$|US\$|USD)\b/.test(t);
}

function showsEuro10(text) {
  const t = String(text).replace(/\u00a0/g, ' ');
  return /€\s*10(?:[.,]00)?|\b10(?:[.,]00)?\s*€/.test(t);
}

/** Conversión a EUR etiquetada (no un euro suelto sin marca). */
function conversionIsLabeledEur(text) {
  const t = String(text).replace(/\u00a0/g, ' ');
  const hasConvertedFigure = /(?:€\s*)?9(?:[.,]00)?(?:\s*€)?|\b9(?:[.,]00)?\s*EUR\b|\bEUR\s*9(?:[.,]00)?/.test(t);
  if (!hasConvertedFigure) return true;
  return /convertid|≈|~|EUR|prefier|preferred|Importe convertido/i.test(t);
}

const MIXED_ROWS = [
  entry({
    id: 'ex-usd',
    amount: 10,
    currency: 'USD',
    entry_date: '2026-06-10',
    notes: NOTE_USD,
  }),
  entry({
    id: 'ex-eur',
    amount: 10,
    currency: 'EUR',
    category: 'housing',
    entry_date: '2026-06-11',
    notes: NOTE_EUR,
  }),
];

describe('P0-3 ExpenseList — importe con moneda original (como el CSV)', () => {
  beforeAll(async () => {
    if (!i18next.isInitialized) {
      await i18next.use(initReactI18next).init({
        lng: 'es',
        fallbackLng: 'es',
        resources: { es: { translation: es } },
        interpolation: { escapeValue: false },
      });
    } else if (i18next.language !== 'es') {
      await i18next.changeLanguage('es');
    }
  });

  it('una fila en USD no se pinta como «€10,00»: muestra 10 en USD y, si hay conversión, va etiquetada en EUR', () => {
    const html = renderList(MIXED_ROWS, FX);
    const usd = visibleText(rowMarkup(html, NOTE_USD));

    expect.soft(
      showsEuro10(usd),
      `la fila USD no debe pintar el nativo 10 con el símbolo de preferredCurrency («€10,00»). Texto de la fila: ${usd}`,
    ).toBe(false);

    expect.soft(
      showsOriginalUsd10(usd),
      `la fila USD debe mostrar 10 en su moneda original (Intl, $ o USD). Texto de la fila: ${usd}`,
    ).toBe(true);

    expect.soft(
      conversionIsLabeledEur(usd),
      `si la fila muestra la conversión (9 EUR a tasa 0,9), debe ir explícitamente etiquetada en EUR, no un euro suelto. Texto de la fila: ${usd}`,
    ).toBe(true);
  });

  it('una fila ya en EUR se pinta con normalidad en euros', () => {
    const html = renderList(MIXED_ROWS, FX);
    const eur = visibleText(rowMarkup(html, NOTE_EUR));
    expect(
      showsEuro10(eur),
      `la fila EUR debe seguir pintando 10 en euros. Texto de la fila: ${eur}`,
    ).toBe(true);
  });

  it('sin tasa disponible no se inventa una conversión a EUR (ni fallback 0,92 / 1)', () => {
    const html = renderList(
      [entry({ id: 'fx-none', amount: 10, currency: 'USD', entry_date: '2026-06-10', notes: NOTE_USD })],
      { preferredCurrency: PREFERRED, rates: {} },
    );
    const usd = visibleText(rowMarkup(html, NOTE_USD));

    expect.soft(
      showsOriginalUsd10(usd),
      `sin tasa, la fila USD debe conservar el importe original (10 USD / $). Texto de la fila: ${usd}`,
    ).toBe(true);

    expect.soft(
      /€|\bEUR\b/.test(usd),
      `sin tasa no debe pintarse € ni EUR en la fila USD (no hay conversión honesta). Texto de la fila: ${usd}`,
    ).toBe(false);

    expect.soft(
      /0\s*[.,]\s*92|9\s*[.,]\s*20|\b0\.92\b|\b9\.20\b|\b9,20\b|\b0,92\b/.test(usd),
      `sin tasa no debe aparecer el fallback 0,92 ni 9,20 (10×0,92). Texto de la fila: ${usd}`,
    ).toBe(false);
  });
});
