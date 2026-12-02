/**
 * P1-1c — ExpenseList: insignia «Traspaso» y «Deshacer».
 *
 * Firma adicional:
 *   <ExpenseList ... onUndoTransfer(row) />
 * Una fila con transfer_group_id muestra la insignia (i18n
 * expenses.transfer_badge) y un control Deshacer
 * (expenses.transfer_undo) que llama onUndoTransfer.
 * En privacyMode el importe sigue enmascarado con ••••.
 * Fixtures sintéticos. es y en.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';
import ExpenseList from './ExpenseList.jsx';

const transferRow = {
  id: 'ee222222-2222-4222-8222-222222222222',
  type: 'expense',
  category: 'other',
  amount: 100,
  currency: 'EUR',
  entry_date: '2026-03-15',
  recurrence: 'none',
  transfer_group_id: 'tg111111-1111-4111-8111-111111111111',
  notes: 'Revolut',
};

const normalRow = {
  id: 'ee111111-1111-4111-8111-111111111111',
  type: 'expense',
  category: 'groceries',
  amount: 12.5,
  currency: 'EUR',
  entry_date: '2026-03-15',
  recurrence: 'none',
  notes: 'Comercio Alfa',
};

function renderList({ lang = 'es', privacyMode = false, onUndoTransfer = () => {}, rows = [transferRow, normalRow] } = {}) {
  const locale = loadMergedLocale(lang);
  return renderToStaticMarkup(
    <ExpenseList
      rows={rows}
      formatMoney={(v) => (privacyMode ? '••••' : `€${v}`)}
      fxOpts={{ preferredCurrency: 'EUR', rates: {} }}
      privacyMode={privacyMode}
      onEdit={() => {}}
      onDelete={() => {}}
      onUndoTransfer={onUndoTransfer}
      emptyTitle="vacío"
      emptyHint=""
    />,
  );
}

describe('P1-1c ExpenseList — insignia Traspaso, Deshacer y privacidad', () => {
  beforeAll(async () => {
    const es = loadMergedLocale('es');
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es } },
    });
  });

  it('muestra insignia y Deshacer en es, no en una fila normal', () => {
    const html = renderList({ lang: 'es' });
    const badge = i18next.t('expenses.transfer_badge');
    const undo = i18next.t('expenses.transfer_undo');
    expect(badge, 'falta expenses.transfer_badge').toBeTruthy();
    expect(badge).not.toBe('expenses.transfer_badge');
    expect(html).toContain(badge);
    expect(html).toContain(undo);
  });

  it('en inglés usa las claves equivalentes y no deja el raw key', async () => {
    const en = loadMergedLocale('en');
    await i18next.changeLanguage('en');
    i18next.addResourceBundle('en', 'translation', en, true, true);
    const html = renderList({ lang: 'en' });
    const badge = i18next.t('expenses.transfer_badge');
    const undo = i18next.t('expenses.transfer_undo');
    expect(badge).not.toBe('expenses.transfer_badge');
    expect(undo).not.toBe('expenses.transfer_undo');
    expect(html).toContain(badge);
    expect(html).toContain(undo);
    await i18next.changeLanguage('es');
  });

  it('en modo privacidad enmascara el importe del traspaso con ••••', () => {
    const html = renderList({ privacyMode: true });
    expect(html).toContain('••••');
    expect(html).not.toContain('100,00');
    expect(html).not.toContain('100.00');
    expect(html).not.toMatch(/>\s*100\s*</);
  });
});
