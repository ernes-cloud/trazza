import { proxyRequest } from './_proxy.js';

// FX rates (currencyService) — mirrors the Vite dev proxy: /api/frankfurter/*
// → https://api.frankfurter.dev/v1/*. Without this function, production had
// no exchange-rate source and every conversion silently fell back to rate 1.
export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.statusCode = 204;
    res.end();
    return;
  }

  const suffix = req.url.replace(/^\/api\/frankfurter/, '') || '/';
  const targetUrl = `https://api.frankfurter.dev/v1${suffix}`;

  await proxyRequest(targetUrl, req, res);
}
