import { useState, useEffect, useMemo } from 'react';
import { currencyService } from '@/services/currencyService';
import { detectForeignCurrencies } from '@/services/expenseService';

/**
 * Unique { from, to } pairs for FX loading — entries/templates → preferred,
 * budgets currency, each goal currency, and each goal → preferred.
 */
export function collectExpenseRatePairs({
  entries = [],
  templates = [],
  preferredCurrency,
  budgetsCurrency,
  goals = [],
} = {}) {
  const pref = String(preferredCurrency || '').trim().toUpperCase();
  const seen = new Set();
  const pairs = [];

  const addPair = (from, to) => {
    const f = String(from || '').trim().toUpperCase();
    const t = String(to || '').trim().toUpperCase();
    if (!f || !t || f === t) return;
    const key = `${f}->${t}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ from: f, to: t });
  };

  const sourceCurrencies = new Set();
  for (const e of entries) {
    const c = e?.currency;
    if (c && typeof c === 'string') sourceCurrencies.add(c.trim().toUpperCase());
  }
  for (const tpl of templates) {
    const c = tpl?.currency;
    if (c && typeof c === 'string') sourceCurrencies.add(c.trim().toUpperCase());
  }

  const bud = budgetsCurrency ? String(budgetsCurrency).trim().toUpperCase() : null;
  const goalCurrencies = [...new Set(
    (goals || [])
      .map((g) => g?.currency)
      .filter(Boolean)
      .map((c) => String(c).trim().toUpperCase()),
  )];

  for (const from of sourceCurrencies) {
    addPair(from, pref);
    if (bud) addPair(from, bud);
    for (const gc of goalCurrencies) addPair(from, gc);
  }

  for (const gc of goalCurrencies) {
    addPair(gc, pref);
  }

  return pairs;
}

/**
 * Loads FX rates for foreign currencies present in expense rows/templates.
 * Only stores rates that are finite and > 0 (no fallback to 1).
 * Flat `rates` maps source → preferred; `ratesByTarget[to][from]` holds other targets.
 */
export function useExpenseRates(entries = [], templates = [], preferredCurrency, extra = {}) {
  const { budgetsCurrency, goals = [] } = extra || {};
  const [ratesByTarget, setRatesByTarget] = useState({});
  const [loading, setLoading] = useState(false);

  const pairs = useMemo(
    () => collectExpenseRatePairs({
      entries, templates, preferredCurrency, budgetsCurrency, goals,
    }),
    [entries, templates, preferredCurrency, budgetsCurrency, goals],
  );

  const pairKey = pairs.map((p) => `${p.from}->${p.to}`).join('|');

  const foreignCurrencies = useMemo(() => {
    const fromEntries = detectForeignCurrencies(entries, preferredCurrency);
    const pref = String(preferredCurrency || '').trim().toUpperCase();
    const fromTemplates = (templates || [])
      .map((t) => t.currency)
      .filter((c) => c && typeof c === 'string' && c.trim().toUpperCase() !== pref)
      .map((c) => c.trim().toUpperCase());
    return [...new Set([...fromEntries, ...fromTemplates])];
  }, [entries, templates, preferredCurrency]);

  useEffect(() => {
    if (!preferredCurrency || pairs.length === 0) {
      setRatesByTarget({});
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      const byTarget = {};
      await Promise.all(pairs.map(async ({ from, to }) => {
        try {
          const rate = await currencyService.getExchangeRate(from, to, { allowFallback: false });
          if (Number.isFinite(rate) && rate > 0) {
            if (!byTarget[to]) byTarget[to] = {};
            byTarget[to][from] = rate;
          }
        } catch {
          /* omit unusable rate */
        }
      }));
      if (!cancelled) {
        setRatesByTarget(byTarget);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [preferredCurrency, pairKey, pairs]);

  const pref = String(preferredCurrency || '').trim().toUpperCase();
  const rates = ratesByTarget[pref] || {};

  const fxOpts = useMemo(
    () => ({
      preferredCurrency,
      rates,
      ratesByTarget,
      goals,
    }),
    [preferredCurrency, rates, ratesByTarget, goals],
  );

  return { fxOpts, rates, ratesByTarget, loading, foreignCurrencies };
}
