import { proxyRequest } from './_proxy.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.statusCode = 204;
    res.end();
    return;
  }

  const suffix = req.url.replace(/^\/api\/yahoo2/, '') || '/';
  const targetUrl = `https://query2.finance.yahoo.com${suffix}`;

  await proxyRequest(targetUrl, req, res, {
    Origin: 'https://finance.yahoo.com',
    Referer: 'https://finance.yahoo.com/',
  });
}
