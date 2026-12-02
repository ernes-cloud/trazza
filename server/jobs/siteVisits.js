/**
 * Visitas diarias a partir del log de nginx → tabla site_visits_daily.
 *
 * Cada 6 h relee TODOS los logs retenidos (14 días, rotación diaria; los .gz
 * se descomprimen en memoria) y reescribe los recuentos de cada día. Releer
 * todo en vez de llevar un cursor hace el job idempotente y a prueba de
 * reinicios, y rellena solo el histórico la primera vez. Son unas decenas de MB
 * de texto: un segundo de CPU cada 6 horas.
 *
 * Privacidad: las IPs se usan solo en memoria para contar distintos por día;
 * a la tabla llegan números. El log lo escribe nginx igualmente.
 *
 * El fichero es de www-data (el usuario del servicio), así que no hace falta
 * ningún permiso extra. Fuera de producción (no existe el log) no hace nada.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { supabaseAdmin } from '../lib/adminSupabase.js';
import { aggregateDailyVisits } from '../lib/visitLog.js';
import { addLog } from '../lib/logBuffer.js';

const LOG_DIR = process.env.NGINX_LOG_DIR || '/var/log/nginx';
const LOG_PREFIX = 'access.log';
const RUN_EVERY_MS = 6 * 60 * 60 * 1000;
const STARTUP_DELAY_MS = 90 * 1000;
// El propio servidor (crons, comprobaciones, curl desde ssh) no es un visitante.
const IGNORE_IPS = ['127.0.0.1', '::1', ...(process.env.SERVER_PUBLIC_IPS || '').split(',').map(s => s.trim()).filter(Boolean)];

function readAllLogLines() {
  let files;
  try {
    files = fs.readdirSync(LOG_DIR).filter(f => f.startsWith(LOG_PREFIX));
  } catch {
    return null; // sin log (dev local): el job no aplica
  }
  const lines = [];
  for (const f of files) {
    try {
      const raw = fs.readFileSync(path.join(LOG_DIR, f));
      const text = f.endsWith('.gz') ? zlib.gunzipSync(raw).toString('utf8') : raw.toString('utf8');
      for (const l of text.split('\n')) if (l) lines.push(l);
    } catch (e) {
      console.warn(`[siteVisits] no se pudo leer ${f}: ${e.message}`);
    }
  }
  return lines;
}

export async function runSiteVisits() {
  const lines = readAllLogLines();
  if (!lines) return { skipped: 'no-log' };

  // El primer día retenido empieza a la hora de la rotación: está a medias.
  const byDay = aggregateDailyVisits(lines, { ignoreIps: IGNORE_IPS, skipFirstDay: true });
  const rows = Object.entries(byDay).map(([day, v]) => ({
    day, visitors: v.visitors, app_users: v.appUsers, updated_at: new Date().toISOString(),
  }));
  if (rows.length === 0) return { days: 0 };

  const { error } = await supabaseAdmin.from('site_visits_daily').upsert(rows, { onConflict: 'day' });
  if (error) throw new Error(`site_visits_daily upsert: ${error.message}`);

  const summary = { days: rows.length, lines: lines.length, last: rows[rows.length - 1] };
  console.log('[siteVisits]', JSON.stringify(summary));
  addLog('info', 'visits', `Visitas: ${rows.length} días reescritos`);
  return summary;
}

export function startSiteVisitsCron() {
  if (!supabaseAdmin) {
    console.warn('[siteVisits] Supabase admin client not configured — cron disabled.');
    return;
  }
  const run = () => runSiteVisits().catch(e => console.error('[siteVisits] run error:', e.message));
  setTimeout(run, STARTUP_DELAY_MS);
  setInterval(run, RUN_EVERY_MS);
  console.log('[siteVisits] Cron scheduled (every 6 h, rewrites all retained days).');
}
