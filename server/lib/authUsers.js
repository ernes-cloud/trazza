/**
 * Todas las cuentas de Supabase Auth (email, confirmación, metadatos), paginado.
 * `listUsers` corta en 1000 por página; con el tope de páginas no hay bucle
 * infinito si la API devolviera siempre páginas llenas.
 *
 * ADMIN-USERS-TIMEOUT: `auth-js` listUsers no acepta AbortSignal, así que con
 * presupuesto (`deadline`) el corte va entre páginas: si el tiempo se acaba,
 * la siguiente página ni se pide y se lanza `DeadlineError` para que el
 * llamador decida (guard → 504, o degradar el apartado).
 */

import { DeadlineError } from './deadline.js';

const PER_PAGE = 1000;
const MAX_PAGES = 50;

export async function listAllAuthUsers(supabaseAdmin, { deadline } = {}) {
  const users = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error) throw new Error(`listUsers: ${error.message}`);
    const batch = data?.users || [];
    users.push(...batch);
    if (batch.length < PER_PAGE) break;
    if (deadline?.expired()) throw new DeadlineError(deadline.ms);
  }
  return users;
}
