/**
 * Estado de la pantalla de Gastos que sale de la fila de preferencias compartida
 * (UserPreferencesContext): divisa, objetivo anual, fondo inicial, presupuestos,
 * categorías personalizadas, layout de widgets y avisos de fin de recurrente.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/ui/use-toast';
import { useUserPreferences } from '@/contexts/UserPreferencesContext';

const isMissingCurrencyColumn = (error) => error?.code === '42703' || error?.code === 'PGRST204';

export function useExpensePreferences(userId) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { preferences, loading: prefsLoading, error: prefsError, savePreferences } = useUserPreferences();

  const [preferredCurrency, setPreferredCurrency] = useState(
    () => preferences?.preferred_currency || 'EUR',
  );
  const [savingsGoal, setSavingsGoal] = useState(null);
  const [initialBalance, setInitialBalance] = useState(0);
  const [budgets, setBudgets] = useState(
    () => (preferences?.expense_budgets && typeof preferences.expense_budgets === 'object'
      ? preferences.expense_budgets
      : {}),
  );
  const [budgetsCurrency, setBudgetsCurrency] = useState(
    () => preferences?.expense_budgets_currency || preferences?.preferred_currency || 'EUR',
  );
  const [customCategories, setCustomCategories] = useState({ expense: [], income: [] });
  const [savedWidgets, setSavedWidgets] = useState(null);
  const [alertPrefsRaw, setAlertPrefsRaw] = useState(null);
  const [initReady, setInitReady] = useState(false);

  const appliedFor = useRef(null);
  useEffect(() => {
    if (!userId || prefsLoading || appliedFor.current === userId) return;
    appliedFor.current = userId;
    if (prefsError) {
      toast({ title: t('expenses.toast_error'), description: prefsError.message, variant: 'destructive' });
      setInitReady(true);
      return;
    }
    const data = preferences;
    if (data?.preferred_currency) setPreferredCurrency(data.preferred_currency);
    const goal = parseFloat(data?.savings_goal_annual);
    setSavingsGoal(Number.isFinite(goal) && goal > 0 ? goal : null);
    const initial = parseFloat(data?.savings_initial_balance);
    setInitialBalance(Number.isFinite(initial) ? initial : 0);
    if (data?.expense_budgets && typeof data.expense_budgets === 'object') setBudgets(data.expense_budgets);
    if (data?.expense_budgets_currency) {
      setBudgetsCurrency(data.expense_budgets_currency);
    } else if (data?.preferred_currency) {
      setBudgetsCurrency(data.preferred_currency);
    }
    setSavedWidgets(data?.expenses_widgets ?? null);
    setAlertPrefsRaw(data?.recurring_end_alerts ?? null);
    const cc = data?.custom_categories;
    if (cc && typeof cc === 'object') {
      setCustomCategories({
        expense: Array.isArray(cc.expense) ? cc.expense : [],
        income: Array.isArray(cc.income) ? cc.income : [],
      });
    }
    setInitReady(true);
  }, [userId, prefsLoading, preferences, prefsError]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveBudgets = useCallback(async (map, currency) => {
    const cur = String(currency || '').trim().toUpperCase();
    const pref = String(preferredCurrency || preferences?.preferred_currency || '').trim().toUpperCase();
    const patch = { expense_budgets: map, expense_budgets_currency: cur };
    const { error } = await savePreferences(patch);
    if (!error) {
      setBudgets(map);
      setBudgetsCurrency(cur);
      toast({ title: t('expenses.budgets_saved') });
      return true;
    }
    if (isMissingCurrencyColumn(error) && cur === pref) {
      const retry = await savePreferences({ expense_budgets: map });
      if (!retry.error) {
        setBudgets(map);
        toast({ title: t('expenses.budgets_saved') });
        return true;
      }
    }
    if (isMissingCurrencyColumn(error)) {
      toast({
        title: t('expenses.toast_error'),
        description: t('expenses.budgets_currency_needs_migration'),
        variant: 'destructive',
      });
      return false;
    }
    toast({ title: t('expenses.toast_error'), description: error.message, variant: 'destructive' });
    return false;
  }, [savePreferences, preferredCurrency, preferences, toast, t]);

  return {
    initReady,
    preferredCurrency,
    savingsGoal, setSavingsGoal,
    initialBalance, setInitialBalance,
    budgets, setBudgets,
    budgetsCurrency, setBudgetsCurrency,
    saveBudgets,
    customCategories, setCustomCategories,
    savedWidgets, setSavedWidgets,
    alertPrefsRaw,
  };
}
