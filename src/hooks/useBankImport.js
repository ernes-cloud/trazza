import { useCallback } from 'react';
import { fetchExpenseImportKeys } from '@/services/expenses/paginatedFetch';
import { applyExpenseImportKeysResult } from '@/services/expenses/expenseFetchResult';
import { retryPlanAfterUniqueViolation } from '@/services/expenses/bankImportMapper';
import { applyTransferMarks } from '@/services/expenses/transferMatcher';

export const BANK_IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const BANK_IMPORT_MAX_ROWS = 20000;
export const BANK_IMPORT_INSERT_BATCH = 500;

export function assertBankImportLimits({ byteLength, rowCount }) {
  if (byteLength > BANK_IMPORT_MAX_BYTES) {
    return { ok: false, code: 'file_too_large' };
  }
  if (rowCount > BANK_IMPORT_MAX_ROWS) {
    return { ok: false, code: 'too_many_rows' };
  }
  return { ok: true };
}

export function serializeBankImportLog(err) {
  return {
    name: err?.name || 'Error',
    code: err?.code || undefined,
  };
}

/** Convierte filas `{ import_key }` del fetch en un Set de claves (no de objetos). */
export function importKeySetFromFetch(data) {
  return new Set((data || []).map((r) => r.import_key).filter(Boolean));
}

async function insertInBatches(supabase, rows) {
  for (let i = 0; i < rows.length; i += BANK_IMPORT_INSERT_BATCH) {
    const chunk = rows.slice(i, i + BANK_IMPORT_INSERT_BATCH);
    const { error } = await supabase.from('expense_entries').insert(chunk);
    if (error) throw error;
  }
}

export function useBankImport({ supabase, userId, toast, t, reloadEntries }) {
  const openBankImport = useCallback(async ({ setImportedKeys, setIsBankImportOpen }) => {
    const result = await fetchExpenseImportKeys(supabase, userId);
    applyExpenseImportKeysResult(result, {
      setImportedKeys,
      setIsBankImportOpen,
      toast,
      t,
    });
  }, [supabase, userId, toast, t]);

  const handleBankImportConfirm = useCallback(async (rows, meta = {}) => {
    if (!rows.length) return false;
    const { bank, rebuildPlan } = meta;
    const bankLabel = String(bank || '').startsWith('csv:')
      ? t('bank_import.bank_generic')
      : t(`bank_import.bank_${bank}`);

    const runInsert = async (toInsert) => insertInBatches(supabase, toInsert);
    let importedCount = rows.length;

    try {
      await runInsert(rows);
    } catch (error) {
      if (error?.code === '23505' && typeof rebuildPlan === 'function') {
        try {
          const retryResult = await retryPlanAfterUniqueViolation({
            error,
            reloadKeys: async () => {
              const { data, error: loadErr } = await fetchExpenseImportKeys(supabase, userId);
              if (loadErr) throw loadErr;
              return importKeySetFromFetch(data);
            },
            rebuildPlan,
            insertRows: runInsert,
          });
          if (retryResult?.retried) {
            importedCount = retryResult.insertedCount ?? importedCount;
          }
        } catch {
          toast({
            title: t('expenses.toast_error'),
            description: t('bank_import.confirm_error'),
            variant: 'destructive',
          });
          return false;
        }
      } else {
        toast({
          title: t('expenses.toast_error'),
          description: t('bank_import.confirm_error'),
          variant: 'destructive',
        });
        return false;
      }
    }

    if (Array.isArray(meta.transferPairs) && meta.transferPairs.length) {
      try {
        await applyTransferMarks(supabase, { userId, pairs: meta.transferPairs });
      } catch {
        toast({
          title: t('expenses.toast_error'),
          description: t('bank_import.transfer_mark_error'),
          variant: 'destructive',
        });
        await reloadEntries(false);
        return true;
      }
    }

    toast({ title: t('bank_import.toast_done', { count: importedCount, bank: bankLabel }) });
    await reloadEntries(false);
    return true;
  }, [supabase, userId, toast, t, reloadEntries]);

  return { openBankImport, handleBankImportConfirm };
}
