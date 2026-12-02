/**
 * GET /api/admin/logs
 *
 * Server-Sent Events stream of server log entries.
 * Sends the existing buffer on connect, then streams new entries in real-time.
 * Requires admin auth (Bearer token via Authorization header).
 */

import { supabaseAdmin } from '../lib/adminSupabase.js';
import { requireAdmin }  from '../lib/requireAdmin.js';
import { getEntries, subscribe, subscriberCount } from '../lib/logBuffer.js';
import { addLog } from '../lib/logBuffer.js';

export async function adminLogs(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;

  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering
  res.flushHeaders();

  // Send the existing buffer as the initial payload
  const existing = getEntries();
  res.write(`data: ${JSON.stringify({ type: 'init', entries: existing })}\n\n`);

  // Keep-alive comment every 20s so the connection doesn't time out
  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { clearInterval(ping); }
  }, 20_000);

  const unsubscribe = subscribe(res);

  addLog('info', 'system', `Admin console connected (${subscriberCount()} viewers)`);

  req.on('close', () => {
    clearInterval(ping);
    unsubscribe();
  });
}
