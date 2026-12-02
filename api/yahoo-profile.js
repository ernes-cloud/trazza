/**
 * Yahoo Finance crumb proxy — serverless port of plugins/yahoo-crumb-proxy.js.
 *
 * v10/quoteSummary requires a session cookie + crumb; this function performs
 * the crumb dance server-side and exposes GET /api/yahoo-profile/:ticker
 * (same contract as the dev plugin: ?modules=... override supported).
 * The crumb is cached at module level — it survives while the instance is
 * warm and re-fetches on cold start or TTL expiry (no timers: serverless).
 *
 * Consumers: getProfile() (portfolio beta, sector enrichment) and
 * fundSectors (topHoldings look-through). Without this function those
 * features silently degraded in production.
 */
import https from 'https';
import { URL } from 'url';

let cachedCrumb = null;
let cachedCookies = '';
let lastFetch = 0;
let refreshInProgress = false;
const TTL = 55 * 60 * 1000; // 55 minutes

function httpsGet(urlStr, cookies = '') {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const opts = {
      hostname: u.hostname,
      path: u.pathname + u.search,
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/json,*/*;q=0.9',
        'Accept-Language': 'en-US,en;q=0.9',
        ...(cookies ? { Cookie: cookies } : {}),
      },
    };
    const req = https.get(opts, (res) => {
      const setCookieHeaders = res.headers['set-cookie'] || [];
      const newCookies = setCookieHeaders.map((c) => c.split(';')[0]);

      // Follow redirect once
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const redirectUrl = res.headers.location.startsWith('http')
          ? res.headers.location
          : `https://${u.hostname}${res.headers.location}`;
        return httpsGet(redirectUrl, [...cookies.split('; '), ...newCookies].filter(Boolean).join('; '))
          .then(r => resolve({ ...r, cookies: [...newCookies, ...r.cookies.split('; ')].filter(Boolean).join('; ') }))
          .catch(reject);
      }

      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => resolve({ body, cookies: newCookies.join('; '), status: res.statusCode }));
    });
    req.setTimeout(15_000, () => {
      req.destroy();
      reject(new Error('Yahoo crumb fetch timed out after 15s'));
    });
    req.on('error', reject);
  });
}

async function refreshCrumb() {
  if (refreshInProgress) return false;
  refreshInProgress = true;
  try {
    // Step 1: visit finance.yahoo.com to get session cookie
    const r1 = await httpsGet('https://finance.yahoo.com/', '');
    if (!r1.cookies) throw new Error('No cookies from finance.yahoo.com');

    // Step 2: get crumb from query2
    const r2 = await httpsGet('https://query2.finance.yahoo.com/v1/test/getcrumb', r1.cookies);
    const crumb = r2.body.trim();
    if (!crumb || crumb.includes('{') || crumb.length > 50) {
      throw new Error(`Bad crumb response: ${crumb.substring(0, 80)}`);
    }

    cachedCrumb = crumb;
    cachedCookies = r1.cookies;
    lastFetch = Date.now();
    return true;
  } catch (e) {
    console.warn('[yahoo-crumb] Crumb refresh failed:', e.message);
    return false;
  } finally {
    refreshInProgress = false;
  }
}

async function ensureCrumb() {
  if (!cachedCrumb || Date.now() - lastFetch > TTL) {
    await refreshCrumb();
  }
  return { crumb: cachedCrumb, cookies: cachedCookies };
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.statusCode = 204;
    res.end();
    return;
  }

  const match = req.url?.match(/^\/api\/yahoo-profile\/([^/?]+)/);
  if (!match) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Usage: /api/yahoo-profile/:ticker' }));
    return;
  }

  const ticker = decodeURIComponent(match[1]);
  const urlObj = new URL(req.url, 'http://localhost');
  const modules = urlObj.searchParams.get('modules') || 'assetProfile,summaryDetail,defaultKeyStatistics,financialData';

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');

  try {
    const { crumb, cookies } = await ensureCrumb();
    if (!crumb) {
      res.statusCode = 503;
      res.end(JSON.stringify({ error: 'Crumb unavailable' }));
      return;
    }

    // modules must NOT be encoded — Yahoo expects literal commas between module names
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ticker)}?modules=${modules}&crumb=${encodeURIComponent(crumb)}`;
    const r = await httpsGet(url, cookies);

    if (r.status !== 200) {
      // Crumb may have expired — refresh and retry once
      await refreshCrumb();
      const { crumb: newCrumb, cookies: newCookies } = await ensureCrumb();
      if (!newCrumb) throw new Error('Crumb refresh failed');
      const url2 = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ticker)}?modules=${modules}&crumb=${encodeURIComponent(newCrumb)}`;
      const r2 = await httpsGet(url2, newCookies);
      res.statusCode = r2.status;
      res.end(r2.body);
      return;
    }

    res.statusCode = 200;
    res.end(r.body);
  } catch (e) {
    console.error('[yahoo-crumb] Profile fetch error:', e.message);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: e.message }));
  }
}
