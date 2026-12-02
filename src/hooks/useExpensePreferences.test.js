/**
 * P1-4 — useExpensePreferences lee y guarda expense_budgets_currency
 * junto al mapa. Degradación 42703/PGRST204: reintenta sin la moneda solo
 * si coincide con la preferida; si no, error visible (patrón setGoalCompleted).
 *
 * Contrato añadido al hook (el plan no fija nombres; estos son los naturales):
 *   budgetsCurrency, setBudgetsCurrency, saveBudgets(map, currency)
 * El valor se toma del contexto ya cargado en el primer render (el test usa
 * renderToStaticMarkup, sin jsdom ni effects).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k) => k }),
}));

const toast = vi.fn();
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({ toast }),
}));

const savePreferences = vi.fn(async () => ({ error: null }));
const prefsView = {
  preferences: {
    preferred_currency: 'EUR',
    expense_budgets: { groceries: 100 },
    expense_budgets_currency: 'USD',
  },
  loading: false,
  error: null,
  savePreferences,
};
vi.mock('@/contexts/UserPreferencesContext', () => ({
  useUserPreferences: () => prefsView,
}));

const { useExpensePreferences } = await import('./useExpensePreferences.js');

function mountHook(userId = 'user-1') {
  let api;
  function Probe() {
    api = useExpensePreferences(userId);
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return api;
}

describe('P1-4 useExpensePreferences — expense_budgets_currency', () => {
  beforeEach(() => {
    savePreferences.mockReset();
    savePreferences.mockResolvedValue({ error: null });
    toast.mockReset();
  });

  it('expone budgetsCurrency leída de las preferencias ya cargadas', () => {
    const api = mountHook();
    expect(api.budgetsCurrency).toBe('USD');
    expect(api.budgets).toEqual({ groceries: 100 });
    expect(typeof api.saveBudgets).toBe('function');
  });

  it('saveBudgets persiste el mapa y la moneda juntos', async () => {
    const api = mountHook();
    const ok = await api.saveBudgets({ groceries: 120 }, 'USD');
    expect(ok).toBe(true);
    expect(savePreferences).toHaveBeenCalledWith({
      expense_budgets: { groceries: 120 },
      expense_budgets_currency: 'USD',
    });
  });

  it('42703/PGRST204: reintenta sin moneda solo si coincide con la preferida', async () => {
    savePreferences
      .mockResolvedValueOnce({ error: { code: 'PGRST204', message: 'column missing' } })
      .mockResolvedValueOnce({ error: null });
    const api = mountHook();
    const ok = await api.saveBudgets({ groceries: 100 }, 'EUR');
    expect(ok).toBe(true);
    expect(savePreferences).toHaveBeenNthCalledWith(1, {
      expense_budgets: { groceries: 100 },
      expense_budgets_currency: 'EUR',
    });
    expect(savePreferences).toHaveBeenNthCalledWith(2, {
      expense_budgets: { groceries: 100 },
    });
  });

  it('42703/PGRST204: si la moneda no es la preferida, no reintenta y el error es visible', async () => {
    savePreferences.mockResolvedValueOnce({ error: { code: '42703', message: 'column missing' } });
    const api = mountHook();
    const ok = await api.saveBudgets({ groceries: 100 }, 'USD');
    expect(ok).toBe(false);
    expect(savePreferences).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalled();
    const desc = JSON.stringify(toast.mock.calls);
    expect(desc).toMatch(/needs_migration|42703|PGRST204|no existe|migración|migration/i);
  });
});
