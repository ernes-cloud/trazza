/**
 * Private beta administration (admin-only).
 *
 *   GET    /api/admin/beta?status=&q=        — list access requests (+ pendingCount)
 *   PATCH  /api/admin/beta/:userId           — { status: 'approved' | 'rejected' } + email
 *   GET    /api/admin/beta-allowlist         — list allowlist entries
 *   POST   /api/admin/beta-allowlist         — { value, type: 'email' | 'domain' }
 *   DELETE /api/admin/beta-allowlist/:id     — remove an allowlist entry
 *
 * Gating itself lives in the DB (trigger + RLS, migration 20260618). These
 * endpoints let the admin review requests and pre-approve emails/domains.
 */

import { supabaseAdmin } from '../lib/adminSupabase.js';
import { requireAdmin }  from '../lib/requireAdmin.js';
import { sendEmail }     from '../lib/emailTransport.js';
import { addLog }        from '../lib/logBuffer.js';

const VALID_STATUS = ['approved', 'rejected'];
const VALID_FILTER_STATUS = ['pending', 'approved', 'rejected'];
const APP_URL      = process.env.APP_PUBLIC_URL || 'https://trazza.cloud';

// ── Email template (mirrors server/routes/emailNotify.js styling) ──────────────
function betaEmail({ icon, heading, body, cta }) {
  return `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
    <tr><td align="center">
      <table width="540" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08);">
        <tr><td style="background:#0f172a;padding:24px 32px;">
          <p style="margin:0;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">Trazza</p>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 8px;font-size:22px;">${icon}</p>
          <h1 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;line-height:1.3;">${heading}</h1>
          <p style="margin:0 0 20px;font-size:15px;color:#475569;line-height:1.6;">${body}</p>
          ${cta ? `<a href="${cta.href}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">${cta.label}</a>` : ''}
        </td></tr>
        <tr><td style="padding:16px 32px 24px;border-top:1px solid #f1f5f9;">
          <p style="margin:0;font-size:12px;color:#94a3b8;">Enviado por Trazza · <a href="${APP_URL}" style="color:#64748b;text-decoration:underline;">trazza.cloud</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

async function sendDecisionEmail(email, status) {
  const from = process.env.EMAIL_FROM || 'Trazza <noreply@trazza.cloud>';
  let subject, html;

  if (status === 'approved') {
    subject = '✅ Tu acceso a la beta de Trazza está aprobado';
    html = betaEmail({
      icon: '🎉',
      heading: '¡Ya puedes acceder a la beta de Trazza!',
      body: 'Tu solicitud ha sido aprobada. Ya puedes iniciar sesión y empezar a consolidar y analizar tu cartera.',
      cta: { href: `${APP_URL}/auth`, label: 'Iniciar sesión' },
    });
  } else {
    subject = 'Sobre tu solicitud de acceso a Trazza';
    html = betaEmail({
      icon: '📋',
      heading: 'Gracias por tu interés en Trazza',
      body: 'De momento no hemos podido habilitar tu acceso a la beta privada. Guardamos tu solicitud y te avisaremos si se abren nuevas plazas. Gracias por tu paciencia.',
      cta: null,
    });
  }

  await sendEmail({ kind: 'beta_approved', from, to: email, subject, text: subject, html });
}

// ── GET /api/admin/beta ────────────────────────────────────────────────────────
export async function adminListBeta(req, res) {
  const admin = await requireAdmin(req, res, supabaseAdmin);
  if (!admin) return;

  const statusRaw = req.query.status;
  if (statusRaw != null && typeof statusRaw !== 'string') {
    return res.status(400).json({ error: 'Invalid query' });
  }
  const status = (statusRaw || '').trim();   // '', 'pending', 'approved', 'rejected'
  // ?q[]=… llega como array; .toLowerCase() lanzaría TypeError → 500.
  if (req.query.q != null && typeof req.query.q !== 'string') {
    return res.status(400).json({ error: 'Invalid query' });
  }
  if (status && !VALID_FILTER_STATUS.includes(status)) {
    return res.status(400).json({ error: 'Invalid query' });
  }
  const query  = (req.query.q || '').toLowerCase().trim();

  try {
    let sel = supabaseAdmin
      .from('beta_access')
      .select('user_id, email, status, requested_at, decided_at')
      .order('requested_at', { ascending: false })
      .limit(500);

    if (status) {
      sel = sel.eq('status', status);
    }
    if (query) sel = sel.ilike('email', `%${query}%`);

    const { data, error } = await sel;
    if (error) {
      console.error('[adminBeta] list error:', error.message);
      return res.status(500).json({ error: error.message });
    }

    const { count: pendingCount } = await supabaseAdmin
      .from('beta_access')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');

    return res.json({ requests: data || [], pendingCount: pendingCount || 0 });
  } catch (err) {
    console.error('[adminBeta] Unhandled error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// ── PATCH /api/admin/beta/:userId ──────────────────────────────────────────────
export async function adminDecideBeta(req, res) {
  const admin = await requireAdmin(req, res, supabaseAdmin);
  if (!admin) return;

  const { userId } = req.params;
  const { status } = req.body || {};

  if (!userId)                      return res.status(400).json({ error: 'userId is required' });
  if (!VALID_STATUS.includes(status)) return res.status(400).json({ error: `status must be one of: ${VALID_STATUS.join(', ')}` });

  try {
    const { data: updated, error } = await supabaseAdmin
      .from('beta_access')
      .update({ status, decided_at: new Date().toISOString(), decided_by: admin.id })
      .eq('user_id', userId)
      .select('email, status')
      .maybeSingle();

    if (error) {
      console.error('[adminBeta] decide error:', error.message);
      return res.status(500).json({ error: error.message });
    }
    if (!updated) return res.status(404).json({ error: 'Beta request not found' });

    // Resolve the recipient; fall back to Auth if beta_access.email is empty.
    let email = updated.email;
    if (!email) {
      const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(userId);
      email = authUser?.user?.email || null;
    }

    // Send the decision email. The status change already persisted; we surface
    // whether the email actually went out so the admin isn't told a false "sent".
    let emailSent = false;
    let emailError = null;
    if (!email) {
      emailError = 'no recipient email on record';
    } else {
      try {
        await sendDecisionEmail(email, status);
        emailSent = true;
        addLog('ok', 'email', `Beta ${status} → ${email}`);
      } catch (mailErr) {
        emailError = mailErr.message;
        console.error('[adminBeta] email error:', mailErr.message);
        addLog('error', 'email', `Beta decision email failed: ${mailErr.message}`, { email });
      }
    }

    console.log(`[adminBeta] ${admin.id} set ${userId} → ${status} (email ${emailSent ? 'sent' : 'NOT sent: ' + emailError})`);
    return res.json({ ok: true, userId, status, emailSent, emailError });
  } catch (err) {
    console.error('[adminBeta] Unhandled error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// ── Allowlist ──────────────────────────────────────────────────────────────────
export async function adminListAllowlist(req, res) {
  const admin = await requireAdmin(req, res, supabaseAdmin);
  if (!admin) return;

  try {
    const { data, error } = await supabaseAdmin
      .from('beta_allowlist')
      .select('id, value, type, created_at')
      .order('created_at', { ascending: false });
    if (error) return res.status(500).json({ error: error.message });
    return res.json({ entries: data || [] });
  } catch (err) {
    console.error('[adminBeta] allowlist list error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function adminAddAllowlist(req, res) {
  const admin = await requireAdmin(req, res, supabaseAdmin);
  if (!admin) return;

  const typeRaw = req.body?.type;
  const valueRaw = req.body?.value;
  // type:5 (number) hacía .trim() → TypeError → 500; exigir string válido.
  if (typeof typeRaw !== 'string' || !['email', 'domain'].includes(typeRaw.trim())) {
    return res.status(400).json({ error: "type must be 'email' or 'domain'" });
  }
  const type = typeRaw.trim();
  if (typeof valueRaw !== 'string') {
    return res.status(400).json({ error: 'value is required' });
  }
  const value = valueRaw.toLowerCase().trim().replace(/^@/, '');
  if (!value) return res.status(400).json({ error: 'value is required' });

  const emailOk  = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const domainOk = /^[^\s@]+\.[^\s@]+$/.test(value);
  if (type === 'email'  && !emailOk)  return res.status(400).json({ error: 'Invalid email' });
  if (type === 'domain' && !domainOk) return res.status(400).json({ error: 'Invalid domain' });

  try {
    const { data, error } = await supabaseAdmin
      .from('beta_allowlist')
      .upsert({ type, value, added_by: admin.id }, { onConflict: 'type,value' })
      .select('id, value, type, created_at')
      .maybeSingle();
    if (error) return res.status(500).json({ error: error.message });
    return res.json({ ok: true, entry: data });
  } catch (err) {
    console.error('[adminBeta] allowlist add error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function adminRemoveAllowlist(req, res) {
  const admin = await requireAdmin(req, res, supabaseAdmin);
  if (!admin) return;

  const { id } = req.params;
  if (!id) return res.status(400).json({ error: 'id is required' });

  try {
    const { error } = await supabaseAdmin.from('beta_allowlist').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[adminBeta] allowlist remove error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
