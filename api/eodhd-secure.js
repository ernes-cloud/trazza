import https from 'https';
import { URL } from 'url';
import { createClient } from '@supabase/supabase-js';

let supabaseAdmin = null;

function getAdmin() {
  if (supabaseAdmin) return supabaseAdmin;
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  supabaseAdmin = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return supabaseAdmin;
}

async function resolveApiKey(jwt) {
  const admin = getAdmin();
  if (!admin) return null;
  const { data: { user }, error } = await admin.auth.getUser(jwt);
  if (error || !user) return null;
  const { data } = await admin
    .from('user_preferences')
    .select('eodhd_api_key')
    .eq('user_id', user.id)
    .maybeSingle();
  return data?.eodhd_api_key || null;
}

function pipe(targetUrl, res) {
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrl);
    const req = https.request(
      { hostname: u.hostname, path: u.pathname + u.search, headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } },
      (proxyRes) => {
        res.setHeader('Content-Type', proxyRes.headers['content-type'] || 'application/json');
        res.statusCode = proxyRes.statusCode;
        proxyRes.pipe(res, { end: true });
        proxyRes.on('end', resolve);
      }
    );
    req.on('error', reject);
    req.end();
  });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const jwt = (req.headers['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) {
    res.statusCode = 401;
    res.end(JSON.stringify({ error: 'Missing authorization token' }));
    return;
  }

  try {
    const apiKey = await resolveApiKey(jwt);
    if (!apiKey) {
      res.statusCode = 403;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'EODHD API key not configured. Add it in Settings.' }));
      return;
    }

    const suffix = req.url.replace(/^\/api\/eodhd-secure/, '') || '/';
    const sep = suffix.includes('?') ? '&' : '?';
    const targetUrl = `https://eodhd.com/api${suffix}${sep}api_token=${encodeURIComponent(apiKey)}`;

    res.setHeader('Content-Type', 'application/json');
    await pipe(targetUrl, res);
  } catch (e) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Proxy error' }));
    }
  }
}
