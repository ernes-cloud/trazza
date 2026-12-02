// Lista declarativa de mutantes para `npm run mutants` (tools/mutants/run-mutants.mjs).
//
// Cada mutante: { id, file, from, to, tests, why }. El runner sustituye `from` por `to`
// (debe aparecer EXACTAMENTE una vez en `file`), lanza vitest sobre `tests` y espera que
// falle (killed). Si los tests pasan con el mutante, la regla que describe `why` no la
// protege ningún test (SURVIVED).
//
// Al cambiar el código de una de estas líneas, actualiza aquí `from`: el runner corta con
// «NO ENCONTRADO» antes de dar por buena una lista desfasada.

const FISCAL_TESTS = [
  'src/services/tax/twoMonthRule.test.js',
  'src/services/taxReportService.twoMonth.test.js',
  'src/services/taxReportService.test.js',
  'src/services/publicTools/capitalGains.test.js',
];

const RULE = 'src/services/tax/twoMonthRule.js';
const REPORT = 'src/services/taxReportService.js';

export const MUTANTS = [
  // ── Regla de los dos meses (núcleo compartido) ────────────────────────────────
  {
    id: 'rule-window-1-month', file: RULE, tests: FISCAL_TESTS,
    why: 'la ventana es de dos meses antes y después (art. 33.5.f LIRPF)',
    from: 'return { from: addMonths(date, -2), to: addMonths(date, 2) };',
    to: 'return { from: addMonths(date, -1), to: addMonths(date, 1) };',
  },
  {
    id: 'rule-release-all', file: RULE, tests: FISCAL_TESTS,
    why: 'una venta definitiva solo libera la parte de las acciones sin nueva reposición',
    from: 'if (pendingShares > EPS) released = pendingAmount * (carryLeft / pendingShares);',
    to: 'if (pendingShares > EPS) released = pendingAmount;',
  },
  {
    id: 'rule-not-proportional', file: RULE, tests: FISCAL_TESTS,
    why: 'con recompra parcial solo se aplaza la parte proporcional',
    from: 'const own = isLoss ? -gain * (take / baseQty) : 0;',
    to: 'const own = isLoss ? -gain : 0;',
  },
  {
    id: 'rule-computable-without-deferred', file: RULE, tests: FISCAL_TESTS,
    why: 'lo computable descuenta lo aplazado',
    from: 'computable: gain == null ? null : gain + deferred - released,',
    to: 'computable: gain == null ? null : gain - released,',
  },
  // ── Historial parcial: la parte conocida ──────────────────────────────────────
  {
    id: 'partial-core-no-known-part', file: RULE, tests: FISCAL_TESTS,
    why: 'knownPartOnly: el importe de las unidades sin compra no cuenta como ganancia',
    from: 'const excludedProceeds = knownPartOnly && proceedsKnown ? op.netProceedsEur * (missingShares / op.qty) : 0;',
    to: 'const excludedProceeds = 0;',
  },
  {
    id: 'partial-core-defer-all-shares', file: RULE, tests: FISCAL_TESTS,
    why: 'knownPartOnly: solo las unidades conocidas buscan reposición',
    from: 'const need0 = isLoss ? baseQty : Math.min(pendingShares, op.qty);',
    to: 'const need0 = isLoss ? op.qty : Math.min(pendingShares, op.qty);',
  },
  {
    id: 'partial-core-share-over-all', file: RULE, tests: FISCAL_TESTS,
    why: 'knownPartOnly: lo aplazado se reparte sobre las unidades conocidas',
    from: 'const own = isLoss ? -gain * (take / baseQty) : 0;',
    to: 'const own = isLoss ? -gain * (take / op.qty) : 0;',
  },
  {
    id: 'partial-report-excludes-sale', file: REPORT, tests: FISCAL_TESTS,
    why: 'el informe computa la parte conocida de una venta con historial parcial',
    from: 'const core = applyTwoMonthRule(opsSorted.map((o) => o.op), { knownPartOnly: true });',
    to: 'const core = applyTwoMonthRule(opsSorted.map((o) => o.op), { knownPartOnly: false });',
  },
  {
    id: 'partial-report-share-eps', file: REPORT, tests: FISCAL_TESTS,
    why: 'una compra fraccionaria (0,001) no se traga como «sin historial»',
    from: 'const SHARE_EPS = 1e-8;',
    to: 'const SHARE_EPS = 0.01;',
  },
  // ── Agrupación por ISIN (art. 37.2) ───────────────────────────────────────────
  {
    id: 'isin-grouping-by-currency', file: REPORT, tests: FISCAL_TESTS,
    why: 'valores homogéneos = mismo ISIN, sin la divisa',
    from: "if (isin) return { key: `ISIN:${isin}`, byName: false };",
    to: "if (isin) return { key: `ISIN:${isin}:${row?.moneda || 'EUR'}`, byName: false };",
  },
  // ── Comisiones dentro de los valores (art. 35) ────────────────────────────────
  {
    id: 'fee-buy-outside-values', file: REPORT, tests: FISCAL_TESTS,
    why: 'la comisión de compra suma al valor de adquisición',
    from: 'return { value: gross + sign * fee * fr.rate, miss: null };',
    to: 'return { value: gross + (sign > 0 ? 0 : sign * fee * fr.rate), miss: null };',
  },
  {
    id: 'fee-sell-outside-values', file: REPORT, tests: FISCAL_TESTS,
    why: 'la comisión de venta resta del valor de transmisión',
    from: 'return { value: gross + sign * fee * fr.rate, miss: null };',
    to: 'return { value: gross + (sign < 0 ? 0 : sign * fee * fr.rate), miss: null };',
  },
  {
    id: 'fee-trade-also-in-fees', file: REPORT, tests: FISCAL_TESTS,
    why: '«fees» solo lleva los gastos no imputables (no las de compraventa)',
    from: 'if (applyRule && c.isTradeCommission) continue;',
    to: 'if (false && c.isTradeCommission) continue;',
  },
  // ── CSV ───────────────────────────────────────────────────────────────────────
  {
    id: 'csv-round-trunc', file: REPORT, tests: FISCAL_TESTS,
    why: 'el CSV redondea al céntimo (x,xx5 sube)',
    from: 'const num = (v) => (Math.round(v * 100) / 100)',
    to: 'const num = (v) => (Math.trunc(v * 100) / 100)',
  },
  // ── fx_rate del bróker (sentido EUR por unidad de divisa) ─────────────────────
  {
    id: 'degiro-fx-not-inverted', file: 'src/lib/parsers/degiroParser.js',
    tests: ['src/services/tax/degiroFxRate.contract.test.js'],
    why: 'el «Tipo» de DEGIRO (divisa por EUR) hay que invertirlo antes de guardarlo como fx_rate',
    from: 'fill.hasFX = true;',
    to: 'fill.hasFX = true; fill.fxRate = Math.abs(fill.total) / fill.totalEUR;',
  },

  {
    id: 'asset-meta-true-or-exists',
    file: 'supabase/migrations/20261026000100_asset_market_data_service_role.sql',
    tests: ['server/lib/pg20261026.migration.test.js'],
    why: 'update_asset_metadata solo toca activos con posición propia (no true OR EXISTS)',
    from: '  WHERE a.id = p_asset_id\n    AND EXISTS (\n      SELECT 1 FROM public.positions p\n      WHERE p.asset_id = a.id\n        AND (\n          EXISTS (SELECT 1 FROM public.brokers b WHERE b.id = p.broker_id AND b.user_id = auth.uid())\n          OR EXISTS (SELECT 1 FROM public.portfolios pf WHERE pf.id = p.portfolio_id AND pf.user_id = auth.uid())\n        )\n    );',
    to: '  WHERE a.id = p_asset_id\n    AND (true OR EXISTS (\n      SELECT 1 FROM public.positions p\n      WHERE p.asset_id = a.id\n        AND (\n          EXISTS (SELECT 1 FROM public.brokers b WHERE b.id = p.broker_id AND b.user_id = auth.uid())\n          OR EXISTS (SELECT 1 FROM public.portfolios pf WHERE pf.id = p.portfolio_id AND pf.user_id = auth.uid())\n        )\n    ));',
  },
  {
    id: 'force-price-no-reason',
    file: 'server/routes/adminForceAssetPrice.js',
    tests: ['server/routes/adminForceAssetPrice.test.js'],
    why: 'force-asset-price exige reason no vacío',
    from: "  if (!reason) {\n    return res.status(400).json({ error: 'reason (non-empty string) required' });\n  }\n",
    to: '  // mutant: sin chequeo de reason\n',
  },
  {
    id: 'force-price-coerce-number',
    file: 'server/routes/adminForceAssetPrice.js',
    tests: ['server/routes/adminForceAssetPrice.test.js'],
    why: 'price solo typeof number (rechaza "10", true)',
    from: '  const price = req.body?.price;\n',
    to: '  const price = Number(req.body?.price);\n',
  },
  {
    id: 'force-price-clear-null-rpc',
    file: 'server/routes/adminForceAssetPrice.js',
    tests: ['server/routes/adminForceAssetPrice.test.js'],
    why: 'no volver al clear-NULL + update_asset_market_data',
    from: "  const { data: applied, error: rpcErr } = await supabaseAdmin.rpc('force_asset_price', {\n    p_asset_id: assetId,\n    p_new_price: price,\n    p_reason: reason,\n    p_admin_user_id: user.id,\n  });\n",
    to: "  await supabaseAdmin.from('assets').update({ current_price: null }).eq('id', assetId);\n  const { data: applied, error: rpcErr } = await supabaseAdmin.rpc('update_asset_market_data', {\n    p_asset_id: assetId,\n    p_current_price: price,\n  });\n",
  },
  {
    id: 'force-price-no-audit-rpc',
    file: 'server/routes/adminForceAssetPrice.js',
    tests: ['server/routes/adminForceAssetPrice.test.js'],
    why: 'la auditoría es force_asset_price (tabla), no solo addLog',
    from: "  const { data: applied, error: rpcErr } = await supabaseAdmin.rpc('force_asset_price', {\n    p_asset_id: assetId,\n    p_new_price: price,\n    p_reason: reason,\n    p_admin_user_id: user.id,\n  });\n  if (rpcErr) return res.status(500).json({ error: rpcErr.message });\n  if (applied === false) {\n    return res.status(500).json({ error: 'force_asset_price rejected the update' });\n  }\n\n  addLog('info', 'system', `force-asset-price ${row.ticker || assetId}: ${row.current_price} → ${price}`, {\n    assetId, by: user.id, reason,\n  });\n",
    to: "  const { error: updErr } = await supabaseAdmin.from('assets').update({ current_price: price }).eq('id', assetId);\n  if (updErr) return res.status(500).json({ error: updErr.message });\n  addLog('info', 'system', `force-asset-price ${row.ticker || assetId}: ${row.current_price} → ${price}`, {\n    assetId, by: user.id, reason,\n  });\n",
  },
  {
    id: 'force-price-ignore-applied-false',
    file: 'server/routes/adminForceAssetPrice.js',
    tests: ['server/routes/adminForceAssetPrice.test.js'],
    why: 'applied===false debe devolver 500 (RPC rechazó el update)',
    from: "  if (applied === false) {\n    return res.status(500).json({ error: 'force_asset_price rejected the update' });\n  }\n",
    to: '  // mutant: ignore applied===false\n',
  },
  {
    id: 'force-price-ignore-rpc-err',
    file: 'server/routes/adminForceAssetPrice.js',
    tests: ['server/routes/adminForceAssetPrice.test.js'],
    why: 'rpcErr debe devolver 500 (fallo de la RPC)',
    from: '  if (rpcErr) return res.status(500).json({ error: rpcErr.message });\n',
    to: '  // mutant: ignore rpcErr\n',
  },
  {
    id: 'readErr',
    file: 'server/routes/adminForceAssetPrice.js',
    tests: ['server/routes/adminForceAssetPrice.test.js'],
    why: 'un fallo al leer el asset es 500, no un 404 «asset not found»',
    from: '  if (readErr) return res.status(500).json({ error: readErr.message });\n',
    to: '  // mutant: ignore readErr\n',
  },
  {
    id: 'validate-existing-first',
    file: 'supabase/migrations/20261027000100_assets_insert_server_only.sql',
    tests: ['server/lib/pg20261026.migration.test.js'],
    why: 'ensure_asset devuelve el existente ANTES de validar (legados con ISIN/divisa raros no rompen el import)',
    from: '  IF FOUND THEN\n    RETURN aid;\n  END IF;\n',
    to: '  -- mutant: sin early return del existente\n',
  },
  // ── Cash M2 (liquidez duplicada) ────────────────────────────────────────────
  {
    id: 'cash-m2-pos-sin-broker',
    file: 'src/lib/cashIdentity.js',
    tests: [
      'src/lib/cashIdentity.test.js',
      'src/lib/cashIdentity.m2.test.js',
      'src/lib/cashIdentity.r12.test.js',
      'src/hooks/useManualEntries.cash.v2.test.js',
      'src/services/import/existingAssets.cashRefs.test.js',
    ],
    why: 'findCashPosition no debe abonar liquidez de otro broker',
    from: '    if (brokerId != null && p?.broker_id != null && p.broker_id !== brokerId) continue;',
    to: '    /* mutant cash-m2-pos-sin-broker */',
  },
  {
    id: 'cash-m2-isTicker-sin-upper',
    file: 'src/lib/cashIdentity.js',
    tests: [
      'src/lib/cashIdentity.test.js',
      'src/lib/cashIdentity.m2.test.js',
      'src/lib/cashIdentity.r12.test.js',
    ],
    why: 'matchesCashIdentity / isCashTickerForCurrency normaliza trim/toUpperCase',
    from: "export function currencyFromCanonicalCashTicker(ticker) {\n  const t = String(ticker ?? '').trim().toUpperCase();\n  const m = t.match(CANONICAL_CASH_RE);\n  return m ? m[1] : null;\n}",
    to: "export function currencyFromCanonicalCashTicker(ticker) {\n  const t = String(ticker ?? '');\n  const m = t.match(CANONICAL_CASH_RE);\n  return m ? m[1] : null;\n}",
  },
  {
    id: 'cash-m2-planner-sin-findCashPosition',
    file: 'src/services/import/importPlanner.js',
    tests: [
      'src/services/import/importPlanner.cash.test.js',
      'src/services/import/existingAssets.cashRefs.test.js',
    ],
    why: 'el planner resuelve liquidez por la posición del broker',
    from: '    const cashPos = isCashRow\n      ? findCashPosition(existingPositions, { currency: cashCur })\n      : null;',
    to: '    const cashPos = null;',
  },
  {
    id: 'cash-m2-share-filter-wiring',
    file: 'server/routes/sharePortfolio.js',
    tests: ['server/routes/sharePortfolio.filter.test.js'],
    why: 'getShare debe excluir CASH_* del invertido en el endpoint público',
    from: '    const invested = (rawPositions || []).filter(includesInvestedSharePosition);',
    to: '    const invested = (rawPositions || []).filter(() => true);',
  },
  {
    id: 'cash-m2-notif-filter-wiring',
    file: 'server/jobs/notificationCron.js',
    tests: ['server/jobs/notificationCron.filter.test.js'],
    why: 'el cron no debe vigilar dividendos/earnings de CASH_*',
    from: '  const invested = positions.filter(includesInvestedNotificationPosition);',
    to: '  const invested = positions.filter(() => true);',
  },
];
