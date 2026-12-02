import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Landmark, Loader2, UploadCloud, AlertTriangle, CheckCircle2, ArrowLeft, EyeOff,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { extractXlsxRows, rowsToCsv } from '@/lib/xlsxReader';
import { detectBankStatement } from '@/lib/parsers/bank/bankDetect';
import { auditRunningBalance, splitCsvRecords } from '@/lib/parsers/bank/bankCsv';
import { decodeBankFile } from '@/lib/parsers/bank/bankFileDecode';
import { sniffCsv, suggestMapping, parseGenericCsv } from '@/lib/parsers/bank/genericCsvParser';
import { classifyStatement, summarizeIntents } from '@/services/expenses/bankNoiseClassifier';
import {
  buildPreviewRows,
  buildBankImportPlan,
  collectTransferPairs,
  csvBankSlug,
  requireAccountLabel,
  mappingStorageKey,
  TRANSFER_REVIEW_NOT_A_TRANSFER,
} from '@/services/expenses/bankImportMapper';
import {
  assertBankImportLimits,
  BANK_IMPORT_MAX_BYTES,
  BANK_IMPORT_MAX_ROWS,
  serializeBankImportLog,
} from '@/hooks/useBankImport';
import BankImportColumnMapper from '@/components/expenses/BankImportColumnMapper';
import MerchantRulesDialog from '@/components/expenses/MerchantRulesDialog';
import { useMerchantRules } from '@/hooks/useMerchantRules';
import {
  EXPENSE_CATEGORIES, INCOME_CATEGORIES, categoryLabel,
} from '@/services/expenseService';

const MAPPING_STORAGE_PREFIX = 'trazza_bank_csv_';

const PRIVACY_MASK = '••••';

const BankImportDialog = ({
  open, onOpenChange, userId, defaultCurrency = 'EUR', existingKeys, savedEntries = [], onConfirm, privacyMode = false,
}) => {
  const { t } = useTranslation();
  const [step, setStep] = useState('input'); // 'input' | 'mapping' | 'review'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [detected, setDetected] = useState(null); // { bank, movements, audit }
  const [excluded, setExcluded] = useState(() => new Set());
  const [overrides, setOverrides] = useState({});
  const [genericText, setGenericText] = useState('');
  const [sniffed, setSniffed] = useState(null);
  const [mapping, setMapping] = useState({});
  const [accountLabel, setAccountLabel] = useState('');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [transferResolutions, setTransferResolutions] = useState({});
  const fileRef = useRef(null);

  const {
    rules: userRules,
    reload: reloadMerchantRules,
    createRule,
    updateRule,
    setRuleActive,
    deleteRule,
  } = useMerchantRules(userId);

  useEffect(() => {
    if (open && userId) reloadMerchantRules();
  }, [open, userId, reloadMerchantRules]);

  const reset = () => {
    setStep('input'); setError(null); setDetected(null);
    setExcluded(new Set()); setOverrides({}); setBusy(false);
    setGenericText(''); setSniffed(null); setMapping({}); setAccountLabel('');
    setTransferResolutions({});
  };

  const handleOpenChange = (value) => {
    if (!value) reset();
    onOpenChange(value);
  };

  const classified = useMemo(
    () => (detected ? classifyStatement(detected.movements) : []),
    [detected],
  );

  const effective = useMemo(
    () => classified.map((entry, index) => (
      overrides[index]?.intent ? { ...entry, intent: overrides[index].intent } : entry
    )),
    [classified, overrides],
  );

  const preview = useMemo(
    () => (detected
      ? buildPreviewRows(effective, {
        bank: detected.bank,
        existingKeys,
        userRules,
        userId,
        savedEntries,
      }).map((row) => ({
        ...row,
        category: overrides[row.index]?.category ?? row.category,
      }))
      : []),
    [effective, detected, existingKeys, overrides, userRules, userId, savedEntries],
  );

  const savedById = useMemo(
    () => new Map((savedEntries || []).map((s) => [s.id, s])),
    [savedEntries],
  );

  const mappingPreviewRows = useMemo(() => {
    if (!sniffed || !genericText) return [];
    const trial = { ...mapping, delimiter: sniffed.delimiter };
    if (!trial.date) return [];
    try {
      const { movements } = parseGenericCsv(genericText, trial);
      return movements.slice(0, 6).map((m) => ({
        date: m.date,
        amount: m.amount,
        merchant: m.merchant,
        currency: m.currency,
      }));
    } catch (e) {
      const log = serializeBankImportLog(e);
      console.error('[bank-import] mapping preview failed:', log.name, log.code);
      return [];
    }
  }, [genericText, mapping, sniffed]);

  const summary = useMemo(() => summarizeIntents(effective), [effective]);
  const duplicateCount = preview.filter((r) => r.isDuplicate).length;
  const toImport = preview.filter((r) => r.intent !== 'ignore' && !r.isDuplicate && !excluded.has(r.index)).length;

  const bankDisplayName = (bank) => (
    String(bank || '').startsWith('csv:') ? t('bank_import.bank_generic') : t(`bank_import.bank_${bank}`)
  );

  const readFileText = async (file) => {
    const sizeCheck = assertBankImportLimits({ byteLength: file.size, rowCount: 0 });
    if (!sizeCheck.ok) throw Object.assign(new Error(sizeCheck.code), { code: sizeCheck.code, name: 'BankImportError' });

    const buf = await file.arrayBuffer();

    if (/\.xlsx$/i.test(file.name || '')) {
      const csv = rowsToCsv(await extractXlsxRows(buf));
      const rowCount = splitCsvRecords(csv, ';').length;
      const rowCheck = assertBankImportLimits({ byteLength: buf.byteLength, rowCount });
      if (!rowCheck.ok) throw Object.assign(new Error(rowCheck.code), { code: rowCheck.code, name: 'BankImportError' });
      return csv;
    }

    const text = decodeBankFile(buf);
    const delim = (text.split(/\r?\n/)[0]?.match(/;/g) || []).length
      >= (text.split(/\r?\n/)[0]?.match(/,/g) || []).length ? ';' : ',';
    const rowCount = splitCsvRecords(text, delim).length;
    const rowCheck = assertBankImportLimits({ byteLength: buf.byteLength, rowCount });
    if (!rowCheck.ok) throw Object.assign(new Error(rowCheck.code), { code: rowCheck.code, name: 'BankImportError' });
    return text;
  };

  const loadMappingFromStorage = (headers) => {
    try {
      const raw = localStorage.getItem(MAPPING_STORAGE_PREFIX + mappingStorageKey(headers));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const saveMappingToStorage = (headers, map, label) => {
    try {
      localStorage.setItem(
        MAPPING_STORAGE_PREFIX + mappingStorageKey(headers),
        JSON.stringify({ mapping: map, accountLabel: label }),
      );
    } catch { /* quota */ }
  };

  const handleFile = async (fileList) => {
    const file = Array.from(fileList || [])[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const text = await readFileText(file);
      const result = detectBankStatement(text);
      if (result) {
        setDetected({ ...result, audit: auditRunningBalance(result.movements) });
        setStep('review');
        return;
      }

      const sniff = sniffCsv(text);
      if (!sniff.headers?.length) {
        setError(t('bank_import.unrecognized'));
        return;
      }

      setGenericText(text);
      setSniffed(sniff);
      const suggested = suggestMapping(sniff.headers);
      const stored = loadMappingFromStorage(sniff.headers);
      const nextMap = { ...suggested, delimiter: sniff.delimiter, ...(stored?.mapping || {}) };
      setMapping(nextMap);
      setAccountLabel(stored?.accountLabel || '');
      setStep('mapping');
    } catch (e) {
      const log = serializeBankImportLog(e);
      console.error('[bank-import] file processing failed:', log.name, log.code);
      if (e?.code === 'file_too_large') setError(t('bank_import.limit_file'));
      else if (e?.code === 'too_many_rows') setError(t('bank_import.limit_rows'));
      else setError(t('bank_import.file_error'));
    } finally {
      setBusy(false);
    }
  };

  const applyGenericMapping = () => {
    setError(null);
    try {
      requireAccountLabel(accountLabel);
      const fullMapping = { ...mapping, delimiter: sniffed.delimiter };
      if (!fullMapping.date || (!fullMapping.amount && !fullMapping.debit && !fullMapping.credit)) {
        setError(t('bank_import.map_required'));
        return;
      }
      const { movements, errors } = parseGenericCsv(genericText, fullMapping);
      if (!movements.length) {
        setError(t('bank_import.file_error'));
        return;
      }
      if (errors.length) {
        const codes = new Set(errors.map((e) => e.code));
        let partialKey = 'bank_import.parse_partial';
        if (codes.size === 1) {
          if (codes.has('invalid_date')) partialKey = 'bank_import.parse_partial_date';
          else if (codes.has('invalid_amount')) partialKey = 'bank_import.parse_partial_amount';
        }
        setError(t(partialKey, { count: errors.length }));
      }
      const bank = csvBankSlug(accountLabel);
      saveMappingToStorage(sniffed.headers, fullMapping, accountLabel);
      setDetected({
        bank,
        movements,
        audit: { ok: true, checked: 0, mismatches: [] },
      });
      setStep('review');
    } catch (e) {
      setError(t('bank_import.map_required'));
    }
  };

  const toggleExcluded = (index) => setExcluded((prev) => {
    const next = new Set(prev);
    if (next.has(index)) next.delete(index); else next.add(index);
    return next;
  });

  const setOverride = (index, patch) => setOverrides((prev) => ({
    ...prev, [index]: { ...prev[index], ...patch },
  }));

  const setTransferResolution = (index, value) => setTransferResolutions((prev) => ({
    ...prev, [index]: value,
  }));

  const confirm = async () => {
    if (!detected || toImport === 0 || busy) return;
    setBusy(true);
    try {
      const plan = buildBankImportPlan(effective, {
        userId,
        bank: detected.bank,
        existingKeys,
        defaultCurrency,
        excludedIndexes: excluded,
        userRules,
      });
      const categoryByKey = new Map(preview.map((r) => [r.importKey, r.category]));
      const idsByKey = new Map();
      const withClientIds = (planRows) => planRows.map((row) => {
        let id = idsByKey.get(row.import_key);
        if (!id) {
          id = crypto.randomUUID();
          idsByKey.set(row.import_key, id);
        }
        return {
          ...row,
          id,
          category: categoryByKey.get(row.import_key) ?? row.category,
        };
      });

      const rows = withClientIds(plan.rows);

      const transferPairs = collectTransferPairs({
        preview,
        resolutions: transferResolutions,
        idsByKey,
      });

      const rebuildPlan = (keys) => {
        const next = buildBankImportPlan(effective, {
          userId,
          bank: detected.bank,
          existingKeys: keys,
          defaultCurrency,
          excludedIndexes: excluded,
          userRules,
        });
        return { rows: withClientIds(next.rows) };
      };

      const ok = await onConfirm(rows, {
        bank: detected.bank,
        rebuildPlan,
        transferPairs,
      });
      if (ok) handleOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  const categoriesFor = (intent) => (intent === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);
  const amountClass = (n) => (n < 0 ? 'text-slate-800 dark:text-slate-100' : 'text-emerald-600 dark:text-emerald-400');

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={`${step === 'review' ? 'max-w-5xl' : 'max-w-lg'} dark:bg-slate-900 border-none p-0 flex flex-col overflow-hidden transition-all`}>
        <div className="h-[3px] w-full shrink-0 bg-linear-to-r from-sky-500 to-emerald-500" />

        <div className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-sky-50 dark:bg-sky-900/25 rounded-xl">
              <Landmark className="w-4 h-4 text-sky-500" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                {t('bank_import.dialog_title')}
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">
                {step === 'review'
                  ? t('bank_import.review_hint', { bank: bankDisplayName(detected?.bank) })
                  : step === 'mapping'
                    ? t('bank_import.map_subtitle')
                    : t('bank_import.dialog_subtitle')}
              </p>
            </div>
          </div>
        </div>

        {step === 'input' && (
          <div className="p-6 space-y-4 overflow-y-auto">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="w-full flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 py-10 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:border-sky-300 dark:hover:border-sky-700 hover:text-sky-600 dark:hover:text-sky-400 disabled:opacity-50 transition-colors"
            >
              {busy
                ? <><Loader2 className="w-5 h-5 animate-spin" />{t('bank_import.processing')}</>
                : <><UploadCloud className="w-5 h-5" />{t('bank_import.drop_cta')}</>}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.txt,text/csv,text/plain"
              className="hidden"
              onChange={(e) => { handleFile(e.target.files); e.target.value = ''; }}
            />

            <p className="text-[10px] text-slate-400 leading-relaxed">{t('bank_import.supported_hint')}</p>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {t('bank_import.limits_hint', { mb: Math.round(BANK_IMPORT_MAX_BYTES / (1024 * 1024)), rows: BANK_IMPORT_MAX_ROWS })}
            </p>
            <p className="text-[10px] text-slate-400 leading-relaxed">{t('bank_import.privacy_hint')}</p>

            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="w-full text-left text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
            >
              {t('merchant_rules.open')}
            </button>

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-800/40 px-3.5 py-2.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}
          </div>
        )}

        {step === 'mapping' && (
          <>
            <BankImportColumnMapper
              headers={sniffed?.headers || []}
              previewRows={mappingPreviewRows}
              mapping={mapping}
              accountLabel={accountLabel}
              onChangeMapping={setMapping}
              onChangeAccountLabel={setAccountLabel}
              preferredCurrency={defaultCurrency}
              privacyMode={privacyMode}
              rates={{}}
            />
            {error && (
              <div className="px-6 pb-2">
                <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 shrink-0 flex items-center gap-2">
              <button
                type="button"
                onClick={reset}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {t('bank_import.back_btn')}
              </button>
              <button
                type="button"
                onClick={applyGenericMapping}
                disabled={busy}
                className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-bold transition-all"
              >
                {t('bank_import.map_continue')}
              </button>
            </div>
          </>
        )}

        {step === 'review' && (
          <>
            <div className="px-6 py-2 border-b border-slate-100 dark:border-slate-800 shrink-0 flex justify-end">
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                {t('merchant_rules.open')}
              </button>
            </div>
            <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold">
              <span className="text-emerald-600 dark:text-emerald-400">{t('bank_import.stat_import', { count: toImport })}</span>
              <span className="text-slate-400">{t('bank_import.stat_ignored', { count: summary.ignore })}</span>
              {duplicateCount > 0 && (
                <span className="text-sky-600 dark:text-sky-400">{t('bank_import.stat_duplicates', { count: duplicateCount })}</span>
              )}
              {summary.needsReview > 0 && (
                <span className="text-amber-600 dark:text-amber-400">{t('bank_import.stat_review', { count: summary.needsReview })}</span>
              )}
              <span className={`ml-auto ${detected?.audit?.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {detected?.audit?.ok
                  ? t('bank_import.audit_ok', { count: detected.audit.checked })
                  : t('bank_import.audit_mismatch', { count: detected?.audit?.mismatches.length || 0 })}
              </span>
            </div>

            <div className="flex-1 overflow-auto px-4 py-3">
              <table className="w-full border-separate border-spacing-0 min-w-[820px]">
                <thead>
                  <tr>
                    {['col_date', 'col_merchant', 'col_amount', 'col_intent', 'col_category', ''].map((k, i) => (
                      <th key={i} className="sticky top-0 bg-white dark:bg-slate-900 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest px-2 py-2 border-b border-slate-100 dark:border-slate-800">
                        {k ? t(`bank_import.${k}`) : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row) => {
                    const off = row.intent === 'ignore' || row.isDuplicate || excluded.has(row.index);
                    return (
                      <tr
                        key={row.importKey}
                        className={`${off ? 'opacity-45' : ''} ${row.needsReview && !off ? 'bg-amber-50/40 dark:bg-amber-900/5' : ''}`}
                        title={row.detail || undefined}
                      >
                        <td className="px-2 py-1 text-[11px] font-medium text-slate-500 tabular-nums whitespace-nowrap">{row.date}</td>
                        <td className="px-2 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100 max-w-[240px] truncate">
                          {row.merchant}
                          {row.proposedTransfer && (
                            <span className="ml-1.5 text-[9px] font-bold uppercase text-violet-500 dark:text-violet-400">
                              {t('bank_import.transfer_between_accounts')}
                            </span>
                          )}
                          {row.transferReview && (
                            <div className="mt-1 flex flex-col gap-1">
                              <span className="text-[9px] font-bold uppercase text-amber-600 dark:text-amber-400">
                                {t('bank_import.transfer_review')}
                              </span>
                              <select
                                value={transferResolutions[row.index] ?? ''}
                                onChange={(e) => setTransferResolution(row.index, e.target.value)}
                                className="w-full max-w-[220px] bg-transparent text-[10px] font-semibold rounded-lg px-1.5 py-1 border border-amber-200/80 dark:border-amber-800/60 dark:bg-slate-900 outline-hidden"
                              >
                                <option value="">{t('bank_import.transfer_pick_placeholder')}</option>
                                <option value={TRANSFER_REVIEW_NOT_A_TRANSFER}>
                                  {t('bank_import.transfer_not_a_transfer')}
                                </option>
                                {row.transferReview.candidateSavedIds.map((id) => {
                                  const saved = savedById.get(id);
                                  if (!saved) return null;
                                  const date = (saved.entry_date || '').split('T')[0];
                                  const account = (saved.import_key || '').split('|')[0] || '—';
                                  const amountLabel = privacyMode
                                    ? PRIVACY_MASK
                                    : `${Number(saved.amount).toFixed(2)} ${saved.currency || ''}`.trim();
                                  return (
                                    <option key={id} value={id}>
                                      {t('bank_import.transfer_pick_option', { date, account, amount: amountLabel })}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          )}
                          {row.isDuplicate && (
                            <span className="ml-1.5 text-[9px] font-bold uppercase text-sky-500">{t('bank_import.badge_duplicate')}</span>
                          )}
                          {row.intent === 'ignore' && !row.isDuplicate && (
                            <span className="ml-1.5 text-[9px] font-bold uppercase text-slate-400">
                              {t(`bank_import.reason_${row.reason}`, t('bank_import.reason_default'))}
                            </span>
                          )}
                        </td>
                        <td className={`px-2 py-1 text-[11px] font-bold tabular-nums text-right whitespace-nowrap ${amountClass(row.amount)}`}>
                          {privacyMode
                            ? PRIVACY_MASK
                            : `${row.amount.toFixed(2)} ${row.currency}`}
                          {row.fee ? (
                            <span className="block text-[9px] font-semibold text-slate-400">
                              {privacyMode
                                ? `+${PRIVACY_MASK}`
                                : `+${row.fee.toFixed(2)} ${t('bank_import.fee_label')}`}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2 py-1">
                          <select
                            value={row.intent}
                            onChange={(e) => setOverride(row.index, { intent: e.target.value })}
                            className="w-full bg-transparent text-[11px] font-semibold rounded-lg px-1.5 py-1 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 dark:bg-slate-900 outline-hidden"
                          >
                            <option value="expense">{t('expenses.form_type_expense')}</option>
                            <option value="income">{t('expenses.form_type_income')}</option>
                            <option value="ignore">{t('bank_import.intent_ignore')}</option>
                          </select>
                        </td>
                        <td className="px-2 py-1">
                          <select
                            value={row.category}
                            disabled={row.intent === 'ignore'}
                            onChange={(e) => setOverride(row.index, { category: e.target.value })}
                            className="w-full bg-transparent text-[11px] font-medium rounded-lg px-1.5 py-1 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 dark:bg-slate-900 outline-hidden disabled:opacity-40"
                          >
                            {categoriesFor(row.intent).map((cat) => (
                              <option key={cat} value={cat}>{categoryLabel(t, cat)}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1 w-[44px]">
                          <button
                            type="button"
                            onClick={() => toggleExcluded(row.index)}
                            disabled={row.intent === 'ignore' || row.isDuplicate}
                            className="p-2 rounded-lg text-slate-300 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                            title={t('bank_import.toggle_row')}
                            aria-label={t('bank_import.toggle_row')}
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 shrink-0 flex flex-col sm:flex-row sm:items-center gap-3">
              <p className="flex-1 text-[10px] text-slate-400 leading-relaxed">{t('bank_import.confirm_hint')}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={reset}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {t('bank_import.back_btn')}
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  disabled={toImport === 0 || busy}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-emerald-500/25 transition-all"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  {t('bank_import.confirm_btn', { count: toImport })}
                </button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
    <MerchantRulesDialog
      open={rulesOpen}
      onOpenChange={setRulesOpen}
      rules={userRules}
      onCreate={createRule}
      onUpdate={updateRule}
      onSetActive={setRuleActive}
      onDelete={deleteRule}
    />
    </>
  );
};

export default BankImportDialog;
