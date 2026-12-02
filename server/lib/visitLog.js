/**
 * Recuento de visitas a partir del log de acceso de nginx — PURO, sin I/O.
 *
 * Trazza no tiene analítica (ni cookies ni terceros: sección 8 de la política
 * de privacidad), así que lo único que dice cuánta gente llega es el log que
 * nginx ya escribe. De aquí solo salen RECUENTOS por día; ninguna IP se guarda.
 *
 * Qué cuenta como persona y no como bot (medido el 2026-10-03): unas 40 IPs
 * diarias piden `/`, pero solo entre 1 y 7 descargan el JavaScript de la app.
 * Los bots y escáneres casi nunca lo hacen, así que «visitante» = IP que pide
 * un `/assets/*.js`. Límite conocido: quien vuelve con el bundle en caché no lo
 * pide otra vez, así que la cifra es un MÍNIMO (cada despliegue cambia el hash
 * y vacía esa caché).
 */

// Formato "combined": IP - usuario [03/Oct/2026:01:48:37 +0000] "GET /x HTTP/2.0" 200 123 "ref" "UA"
const LINE_RE = /^(\S+) \S+ \S+ \[(\d{2})\/(\w{3})\/(\d{4}):[^\]]*\] "(\S+) (\S+)[^"]*" (\d{3}) \S+ "[^"]*" "([^"]*)"/;

const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

export const BOT_UA_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|go-http|java\/|httpclient|axios|node-fetch|scrapy|uptime|monitor|betterstack|facebookexternalhit|whatsapp|telegram/i;

// Peticiones que solo hace la app ya abierta (no la landing).
const APP_API_RE = /^\/api\/(yahoo|yahoo2|yahoo-profile|nasdaq|frankfurter|portfolio-chat|score-portfolio|analyze-|parse-freeform|log-import)/;

/** Una línea del log → { ip, day: 'YYYY-MM-DD', method, path, status, ua } o null. */
export function parseAccessLine(line) {
  const m = LINE_RE.exec(line || '');
  if (!m) return null;
  const month = MONTHS[m[3]];
  if (!month) return null;
  return {
    ip: m[1],
    day: `${m[4]}-${month}-${m[2]}`, // el log va en UTC (+0000)
    method: m[5],
    path: m[6],
    status: Number(m[7]),
    ua: m[8],
  };
}

/** 'visitor' | 'app' | null para una entrada ya parseada. */
export function classifyRequest(entry, { ignoreIps = [] } = {}) {
  if (!entry || entry.method !== 'GET' || entry.status >= 400) return null;
  if (ignoreIps.includes(entry.ip)) return null;
  if (BOT_UA_RE.test(entry.ua)) return null;
  const path = entry.path.split('?')[0];
  if (path.startsWith('/assets/') && path.endsWith('.js')) return 'visitor';
  if (APP_API_RE.test(path)) return 'app';
  return null;
}

/**
 * Líneas del log → { 'YYYY-MM-DD': { visitors, appUsers } } (IPs DISTINTAS por día).
 * `skipFirstDay`: el primer día de los logs retenidos suele estar a medias
 * (empieza a la hora de la rotación), y guardarlo daría un recuento falso.
 */
export function aggregateDailyVisits(lines, { ignoreIps = [], skipFirstDay = false } = {}) {
  const byDay = new Map(); // day → { visitors:Set, app:Set }
  for (const line of lines) {
    const e = parseAccessLine(line);
    const kind = classifyRequest(e, { ignoreIps });
    if (!kind) continue;
    if (!byDay.has(e.day)) byDay.set(e.day, { visitors: new Set(), app: new Set() });
    byDay.get(e.day)[kind === 'visitor' ? 'visitors' : 'app'].add(e.ip);
  }
  const days = [...byDay.keys()].sort();
  const out = {};
  days.forEach((day, i) => {
    if (skipFirstDay && i === 0) return;
    const { visitors, app } = byDay.get(day);
    out[day] = { visitors: visitors.size, appUsers: app.size };
  });
  return out;
}
