// Panel de admin: formateadores y petición autenticada a /api/admin.
// Sacado de src/pages/AdminDashboard.jsx (2026-10-04) sin cambios de lógica.

import { supabase } from '@/lib/customSupabaseClient';

export function fmtNum(n) {
  if (n === undefined || n === null) return '—';
  if (n === Infinity) return '∞';
  return Number(n).toLocaleString();
}

export function fmtTokens(n) {
  if (!n) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

export function fmtDate(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtTime(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export function fmtPct(n) {
  if (n === undefined || n === null) return '—';
  return Number(n).toFixed(1) + '%';
}

// ── Shared request helper ─────────────────────────────────────────────────────
// ADMIN-USERS-TIMEOUT: `adminFetch` no puede quedarse esperando eternamente (ni
// al servidor ni a getSession cuando la sesión ya está en memoria). Toda petición
// admin lleva `AbortSignal` de 20 s por defecto (timeoutMs) y respeta cualquier
// signal del llamador (desmontajes de panel, botón Reintentar).
const DEFAULT_ADMIN_TIMEOUT_MS = 20_000;

/** Helper puro: init de fetch con Bearer + JSON y señal de cancelación compuesta. */
export function adminRequestInit({ token, options = {}, timeoutMs = DEFAULT_ADMIN_TIMEOUT_MS } = {}) {
  const { signal, headers, ...rest } = options;
  return {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
  };
}

export async function adminFetch(path, options = {}) {
  // timeoutMs vive fuera de las opciones HTTP: es el presupuesto de la señal.
  const { timeoutMs, ...restOptions } = options;
  const { data: { session } } = await supabase.auth.getSession();
  return fetch(path, adminRequestInit({ token: session?.access_token || null, options: restOptions, timeoutMs }));
}
