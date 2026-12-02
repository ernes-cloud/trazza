import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { parseAmountInput } from '@/services/expenseService';
import { computeAverageCost, isBlankRow } from '@/services/publicTools/averageCost';
import { TOOL_COLORS } from './PublicToolShell';
import { NumberField, ResultRow, HeroNumber, makeMoney } from './toolUi';

const { TEXT, MUTED, FAINT, RULE } = TOOL_COLORS;

// Ejemplo: dos compras del mismo valor a precios distintos y con comisión, para
// que se vea que el precio medio es una media ponderada por acciones.
const EXAMPLE = [
  { type: 'buy', qty: '20', price: '50', fee: '2' },
  { type: 'buy', qty: '10', price: '62', fee: '2' },
];

/**
 * Calculadora de precio medio de compra: compras y ventas → coste real por
 * acción (comisiones dentro) y punto de equilibrio. La matemática está en
 * services/publicTools/averageCost.js (testeada); aquí solo el formulario.
 */
export default function AverageCostCalculator({ initialRows = EXAMPLE }) {
  const { t, i18n } = useTranslation();
  const { money2, locale } = makeMoney(i18n.language);
  const nextId = useRef(initialRows.length);
  const [rows, setRows] = useState(() => initialRows.map((r, i) => ({ ...r, id: `r${i}` })));

  const update = (id, field, value) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  const remove = (id) => setRows((prev) => prev.filter((r) => r.id !== id));
  const add = (type) => setRows((prev) => {
    nextId.current += 1;
    return [...prev, { id: `r${nextId.current}`, type, qty: '', price: '', fee: '' }];
  });

  // Una fila sin ningún dato (recién añadida) no es un error: se descarta y
  // ya contará cuando el usuario escriba. Si no, «Añadir compra» mostraba al
  // instante «revisa las operaciones incompletas».
  const result = useMemo(() => computeAverageCost(rows.filter((r) => !isBlankRow(r)).map((r) => ({
    id: r.id,
    type: r.type,
    qty: parseAmountInput(r.qty) ?? Number.NaN,
    price: parseAmountInput(r.price) ?? Number.NaN,
    fee: parseAmountInput(r.fee) ?? 0,
  }))), [rows]);

  const qtyFmt = (v) => v.toLocaleString(locale, { maximumFractionDigits: 6 });

  return (
    <div className="bg-white grid lg:grid-cols-5">
      {/* ── Operaciones ── */}
      <div className="lg:col-span-2 p-6 md:p-8 space-y-3" style={{ borderRight: `1px solid ${RULE}` }}>
        {rows.map((r) => (
          <div key={r.id} className="rounded-xl p-3" style={{ border: `1px solid ${RULE}` }}>
            <div className="flex items-center gap-2 mb-2">
              <select
                value={r.type}
                onChange={(e) => update(r.id, 'type', e.target.value)}
                aria-label={t('avg_calc.f_type')}
                className="rounded-lg bg-white px-2 py-1.5 text-[13px] font-semibold outline-hidden focus:ring-2 focus:ring-blue-500/40"
                style={{ border: `1px solid ${RULE}`, color: TEXT }}
              >
                <option value="buy">{t('avg_calc.type_buy')}</option>
                <option value="sell">{t('avg_calc.type_sell')}</option>
              </select>
              <button
                type="button"
                onClick={() => remove(r.id)}
                aria-label={t('avg_calc.remove')}
                className="ml-auto p-1.5 rounded-lg transition-colors hover:bg-slate-50"
              >
                <Trash2 className="w-4 h-4" style={{ color: FAINT }} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <NumberField id={`${r.id}-qty`} label={t('avg_calc.f_qty')} value={r.qty} onChange={(v) => update(r.id, 'qty', v)} />
              <NumberField id={`${r.id}-price`} label={t('avg_calc.f_price')} value={r.price} onChange={(v) => update(r.id, 'price', v)} suffix="€" />
              <NumberField id={`${r.id}-fee`} label={t('avg_calc.f_fee')} value={r.fee} onChange={(v) => update(r.id, 'fee', v)} suffix="€" />
            </div>
          </div>
        ))}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => add('buy')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors hover:bg-slate-50"
            style={{ border: `1px solid ${RULE}`, color: TEXT }}
          >
            <Plus className="w-3.5 h-3.5" />{t('avg_calc.add_buy')}
          </button>
          <button
            type="button"
            onClick={() => add('sell')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors hover:bg-slate-50"
            style={{ border: `1px solid ${RULE}`, color: TEXT }}
          >
            <Plus className="w-3.5 h-3.5" />{t('avg_calc.add_sell')}
          </button>
        </div>

        {result.invalid.length > 0 && (
          <p className="text-[12px] leading-relaxed flex gap-2" style={{ color: '#9a3412' }}>
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: '#c2410c' }} />
            {t('avg_calc.invalid')}
          </p>
        )}
        {result.oversold.length > 0 && (
          <p className="text-[12px] leading-relaxed flex gap-2" style={{ color: '#9a3412' }}>
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: '#c2410c' }} />
            {t('avg_calc.oversold')}
          </p>
        )}
      </div>

      {/* ── Resultado ── */}
      <div className="lg:col-span-3 p-6 md:p-8">
        {result.average === null && result.soldQty === 0 ? (
          <p className="text-[15px] leading-relaxed" style={{ color: MUTED }}>{t('avg_calc.r_empty')}</p>
        ) : (
          <>
            {result.average === null ? (
              // Posición cerrada: el resultado de las ventas SIGUE importando, es
              // justo lo que se declara. Antes se sustituía todo por «añade una
              // compra» y la plusvalía realizada desaparecía.
              <p className="text-[15px] leading-relaxed" style={{ color: MUTED }}>{t('avg_calc.r_closed')}</p>
            ) : (
              <HeroNumber
                label={t('avg_calc.r_avg')}
                value={money2(result.average)}
                sub={t('avg_calc.r_avg_sub', { shares: qtyFmt(result.shares), cost: money2(result.cost) })}
              />
            )}
            <div className="mt-6">
              {result.average !== null && (
                <>
                  <ResultRow label={t('avg_calc.r_shares')} value={qtyFmt(result.shares)} />
                  <ResultRow label={t('avg_calc.r_cost')} value={money2(result.cost)} />
                  <ResultRow label={t('avg_calc.r_fees')} value={money2(result.fees)} />
                </>
              )}
              {/* Con al menos una venta válida, aunque la comisión se coma el
                  importe (sold <= 0): el resultado negativo también se declara. */}
              {result.soldQty > 0 && (
                <ResultRow
                  label={t('avg_calc.r_realized')}
                  value={money2(result.realized)}
                  tone={result.realized < 0 ? 'negative' : undefined}
                />
              )}
            </div>
          </>
        )}

        <p className="text-[13px] mt-5 leading-relaxed" style={{ color: FAINT }}>
          {t('avg_calc.note_tax')}{' '}
          <Link to="/calculadora-plusvalias" className="underline underline-offset-2" style={{ color: TEXT }}>
            {t('avg_calc.note_tax_link')}
          </Link>
        </p>
      </div>
    </div>
  );
}
