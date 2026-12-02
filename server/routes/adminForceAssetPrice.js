/**
 * POST /api/admin/force-asset-price
 *
 * Escape documentado del guard del 15 % del cron de precios (auditoría
 * 7f2c915d A1 / r15b): un split real (p. ej. 10→1) deja el precio nuevo por
 * debajo del 15 % del guardado y el cron lo rechaza para siempre.
 *
 * UNA sola RPC `force_asset_price` escribe el precio nuevo (sin pasar por NULL)
 * e inserta la auditoría en `asset_price_force_log`. addLog es opcional de
 * paso; la fuente de verdad es la tabla.
 *
 * Body: { assetId: uuid, price: number (finito, 0 < n < 1e9), reason: string no vacío }
 * Solo plan admin. `price` debe ser typeof number (rechaza "10", true, etc.).
 */

import { supabaseAdmin } from '../lib/adminSupabase.js';
import { requireAdmin } from '../lib/requireAdmin.js';
import { addLog } from '../lib/logBuffer.js';

export async function adminForceAssetPrice(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;

  const assetId = typeof req.body?.assetId === 'string' ? req.body.assetId.trim() : '';
  const price = req.body?.price;
  const reasonRaw = req.body?.reason;
  const reason = typeof reasonRaw === 'string' ? reasonRaw.trim() : '';
  // Forma UUID canónica (8-4-4-4-12 hex); no exige versión RFC — Postgres acepta cualquiera.
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (
    !assetId
    || !UUID_RE.test(assetId)
    || typeof price !== 'number'
    || !Number.isFinite(price)
    || !(price > 0)
    || !(price < 1e9)
  ) {
    return res.status(400).json({ error: 'assetId (uuid) and price (finite number, 0 < n < 1e9) required' });
  }
  if (!reason) {
    return res.status(400).json({ error: 'reason (non-empty string) required' });
  }

  const { data: row, error: readErr } = await supabaseAdmin
    .from('assets')
    .select('id, ticker, current_price')
    .eq('id', assetId)
    .maybeSingle();
  if (readErr) return res.status(500).json({ error: readErr.message });
  if (!row) return res.status(404).json({ error: 'asset not found' });

  const { data: applied, error: rpcErr } = await supabaseAdmin.rpc('force_asset_price', {
    p_asset_id: assetId,
    p_new_price: price,
    p_reason: reason,
    p_admin_user_id: user.id,
  });
  if (rpcErr) return res.status(500).json({ error: rpcErr.message });
  if (applied === false) {
    return res.status(500).json({ error: 'force_asset_price rejected the update' });
  }

  addLog('info', 'system', `force-asset-price ${row.ticker || assetId}: ${row.current_price} → ${price}`, {
    assetId, by: user.id, reason,
  });
  return res.json({
    ok: true,
    assetId,
    ticker: row.ticker,
    previous: row.current_price,
    price,
    reason,
  });
}
