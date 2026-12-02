/**
 * Shared proxy helper for Vercel serverless functions.
 * Pipes a proxied HTTPS request back to the client response.
 */
import https from 'https';
import { URL } from 'url';

export function proxyRequest(targetUrl, req, res, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrl);
    const options = {
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: req.method || 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
        ...extraHeaders,
      },
    };

    const proxyReq = https.request(options, (proxyRes) => {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Content-Type', proxyRes.headers['content-type'] || 'application/json');
      res.statusCode = proxyRes.statusCode;
      proxyRes.pipe(res, { end: true });
      proxyRes.on('end', resolve);
    });

    proxyReq.on('error', reject);
    proxyReq.end();
  });
}
