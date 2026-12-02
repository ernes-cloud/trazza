import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  EXPENSE_CATEGORIES, INCOME_CATEGORIES, categoryLabel,
} from '@/services/expenseService';

const EMPTY_FORM = {
  entry_type: 'expense',
  match_type: 'contains',
  pattern: '',
  category: 'other',
  active: true,
};

/**
 * Gestión de reglas comercio → categoría. Se renderiza en árbol (sin depender
 * solo del portal de Radix) para que el diálogo de import pueda abrirlo en SSR/tests.
 */
export function MerchantRulesDialog({
  open,
  onOpenChange,
  rules = [],
  onCreate,
  onUpdate,
  onSetActive,
  onDelete,
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setConfirmDeleteId(null);
      setForm(EMPTY_FORM);
    }
  }, [open]);

  if (!open) return null;

  const categoriesFor = (entryType) => (
    entryType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  );

  const startEdit = (rule) => {
    setEditingId(rule.id);
    setConfirmDeleteId(null);
    setForm({
      entry_type: rule.entry_type,
      match_type: rule.match_type,
      pattern: rule.pattern,
      category: rule.category,
      active: rule.active,
    });
  };

  const handleSave = async () => {
    if (!form.pattern.trim() || !form.category) return;
    setBusy(true);
    try {
      if (editingId) {
        await onUpdate(editingId, {
          entry_type: form.entry_type,
          match_type: form.match_type,
          pattern: form.pattern,
          category: form.category,
          active: form.active,
        });
      } else {
        await onCreate({
          entry_type: form.entry_type,
          match_type: form.match_type,
          pattern: form.pattern,
          category: form.category,
          active: form.active,
        });
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setBusy(true);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
    } finally {
      setBusy(false);
    }
  };

  const inputClass = 'w-full px-3 py-2 border rounded-md dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm';
  const labelClass = 'text-[10px] font-bold uppercase text-slate-500 block mb-1';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="merchant-rules-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col rounded-2xl bg-white dark:bg-slate-900 shadow-xl border border-slate-200 dark:border-slate-800">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 flex items-center justify-between gap-2">
          <h2 id="merchant-rules-title" className="text-base font-black text-slate-900 dark:text-white">
            {t('merchant_rules.title')}
          </h2>
          <button
            type="button"
            className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
            onClick={() => onOpenChange(false)}
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="space-y-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3">
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              {editingId ? t('merchant_rules.edit') : t('merchant_rules.create')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>{t('merchant_rules.entry_type')}</label>
                <select
                  className={inputClass}
                  value={form.entry_type}
                  onChange={(e) => setForm((f) => ({
                    ...f,
                    entry_type: e.target.value,
                    category: categoriesFor(e.target.value)[0],
                  }))}
                >
                  <option value="expense">{t('merchant_rules.expense')}</option>
                  <option value="income">{t('merchant_rules.income')}</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>{t('merchant_rules.match_type')}</label>
                <select
                  className={inputClass}
                  value={form.match_type}
                  onChange={(e) => setForm((f) => ({ ...f, match_type: e.target.value }))}
                >
                  <option value="contains">{t('merchant_rules.match_contains')}</option>
                  <option value="exact">{t('merchant_rules.match_exact')}</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelClass}>{t('merchant_rules.pattern')}</label>
              <input
                type="text"
                className={inputClass}
                value={form.pattern}
                placeholder={t('merchant_rules.pattern_hint')}
                onChange={(e) => setForm((f) => ({ ...f, pattern: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelClass}>{t('merchant_rules.category')}</label>
              <select
                className={inputClass}
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {categoriesFor(form.entry_type).map((slug) => (
                  <option key={slug} value={slug}>{categoryLabel(slug, t)}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
              />
              {t('merchant_rules.active')}
            </label>
            <Button type="button" className="w-full" disabled={busy} onClick={handleSave}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : t('merchant_rules.save')}
            </Button>
          </div>

          {rules.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-4">{t('merchant_rules.empty')}</p>
          ) : (
            <ul className="space-y-2">
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className="flex items-start gap-2 rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate" title={rule.pattern}>
                      {rule.pattern}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {rule.entry_type === 'income' ? t('merchant_rules.income') : t('merchant_rules.expense')}
                      {' · '}
                      {rule.match_type === 'exact' ? t('merchant_rules.match_exact') : t('merchant_rules.match_contains')}
                      {' · '}
                      {categoryLabel(rule.category, t)}
                      {!rule.active ? ` · ${t('merchant_rules.active')} ✗` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="p-1.5 text-slate-500 hover:text-sky-600"
                    aria-label={t('merchant_rules.edit')}
                    onClick={() => startEdit(rule)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    className="p-1.5 text-slate-500 hover:text-rose-600"
                    aria-label={t('merchant_rules.delete')}
                    onClick={() => setConfirmDeleteId(rule.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.active}
                    className={`text-[10px] font-bold px-2 py-1 rounded ${rule.active ? 'text-emerald-600' : 'text-slate-400'}`}
                    onClick={() => onSetActive(rule.id, !rule.active)}
                  >
                    {rule.active ? 'ON' : 'OFF'}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {confirmDeleteId && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-900/20 p-3 space-y-2">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                {t('merchant_rules.confirm_delete')}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={busy}
                  onClick={() => handleDelete(confirmDeleteId)}
                >
                  {t('merchant_rules.delete')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmDeleteId(null)}
                >
                  {t('expenses.cancel')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MerchantRulesDialog;
