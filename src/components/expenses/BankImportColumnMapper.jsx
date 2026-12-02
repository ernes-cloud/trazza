import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatExpenseRowAmount } from '@/services/expenses/amountDisplay.js';

const FIELD_DEFS = [
  { key: 'date', labelKey: 'bank_import.map_date', required: true },
  { key: 'amount', labelKey: 'bank_import.map_amount', required: true, altKeys: ['debit'] },
  { key: 'debit', labelKey: 'bank_import.map_debit', required: false },
  { key: 'credit', labelKey: 'bank_import.map_credit', required: false },
  { key: 'concept', labelKey: 'bank_import.map_concept', required: false },
  { key: 'currency', labelKey: 'bank_import.map_currency', required: false },
];

function mappingValid(mapping, accountLabel) {
  const hasDate = !!mapping.date;
  const hasAmount = !!mapping.amount || (!!mapping.debit || !!mapping.credit);
  const hasAccount = String(accountLabel || '').trim() !== '';
  return hasDate && hasAmount && hasAccount;
}

const BankImportColumnMapper = ({
  headers = [],
  previewRows = [],
  mapping = {},
  accountLabel = '',
  onChangeMapping,
  onChangeAccountLabel,
  preferredCurrency = 'EUR',
  privacyMode = false,
  rates = {},
}) => {
  const { t } = useTranslation();
  const valid = mappingValid(mapping, accountLabel);
  const previewSlice = previewRows.slice(0, 5);

  const amountModeDebit = !mapping.amount && (mapping.debit || mapping.credit);

  const previewAmount = (row) => {
    const entry = {
      type: row.amount < 0 ? 'expense' : 'income',
      amount: Math.abs(row.amount),
      currency: row.currency || 'EUR',
    };
    return formatExpenseRowAmount(entry, {
      preferredCurrency,
      rates,
      privacyMode,
      notConvertibleLabel: t('expenses.no_conversion'),
      signed: true,
    });
  };

  const missingHints = useMemo(() => {
    const parts = [];
    if (!mapping.date) parts.push(t('bank_import.map_date'));
    if (!mapping.amount && !mapping.debit && !mapping.credit) {
      parts.push(t('bank_import.map_amount'));
    }
    if (!String(accountLabel).trim()) parts.push(t('bank_import.map_account_label'));
    return parts;
  }, [mapping, accountLabel, t]);

  return (
    <div className="space-y-4 p-6 overflow-y-auto">
      {!valid && missingHints.length > 0 && (
        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
          {t('bank_import.map_required')}: {missingHints.join(' · ')}
        </p>
      )}

      <div>
        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
          {t('bank_import.map_account_label')}
          <span className="text-red-500 ml-0.5" aria-hidden>*</span>
        </label>
        <input
          type="text"
          value={accountLabel}
          onChange={(e) => onChangeAccountLabel(e.target.value)}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-[12px] font-medium text-slate-800 dark:text-slate-100"
          placeholder={t('bank_import.map_account_placeholder')}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {FIELD_DEFS.map(({ key, labelKey, required }) => {
          if (key === 'amount' && amountModeDebit) return null;
          if ((key === 'debit' || key === 'credit') && mapping.amount) return null;
          const req = required && (key !== 'amount' || !amountModeDebit);
          if (key === 'amount' && amountModeDebit) return null;
          return (
            <div key={key}>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                {t(labelKey)}
                {req && <span className="text-red-500 ml-0.5" aria-hidden>*</span>}
              </label>
              <select
                value={mapping[key] || ''}
                onChange={(e) => onChangeMapping({ ...mapping, [key]: e.target.value || undefined })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="">{t('bank_import.map_column_none')}</option>
                {headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      {previewSlice.length > 0 && (
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
            {t('bank_import.map_preview')}
          </p>
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-slate-400">
                <th className="text-left py-1 pr-2">{t('bank_import.col_date')}</th>
                <th className="text-left py-1 pr-2">{t('bank_import.col_merchant')}</th>
                <th className="text-right py-1">{t('bank_import.col_amount')}</th>
              </tr>
            </thead>
            <tbody>
              {previewSlice.map((row, idx) => (
                <tr key={idx} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-1 pr-2 tabular-nums text-slate-500 whitespace-nowrap">{row.date}</td>
                  <td className="py-1 pr-2 font-semibold text-slate-800 dark:text-slate-100 max-w-[200px] truncate">
                    {row.merchant}
                  </td>
                  <td className="py-1 text-right font-bold tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {previewAmount(row)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default BankImportColumnMapper;
export { BankImportColumnMapper };
