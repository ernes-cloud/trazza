import { describe, it, expect } from 'vitest';
import { createApp } from './app.js';

function listMountedRoutes(app) {
  const routes = [];
  for (const layer of app?._router?.stack || []) {
    if (!layer.route?.path) continue;
    const methods = Object.keys(layer.route.methods || {}).filter((m) => layer.route.methods[m]);
    for (const method of methods) {
      routes.push(`${method.toUpperCase()} ${layer.route.path}`);
    }
  }
  return routes.sort();
}

describe('createApp route contract (m-3)', () => {
  it('mounts the exact 41 method+path contract routes', () => {
    const app = createApp();
    const contract = listMountedRoutes(app);

    expect(contract).toEqual([
      'DELETE /api/admin/beta-allowlist/:id',
      'DELETE /api/admin/blog/:id',
      'GET /api/admin/beta',
      'GET /api/admin/beta-allowlist',
      'GET /api/admin/blog',
      'GET /api/admin/funnel',
      'GET /api/admin/health',
      'GET /api/admin/logs',
      'GET /api/admin/parser-candidates',
      'GET /api/admin/stats',
      'GET /api/admin/users',
      'GET /api/eodhd-secure/*',
      'GET /api/eodhd/*',
      'GET /api/frankfurter/*',
      'GET /api/market-calendar/:kind',
      'GET /api/nasdaq/*',
      'GET /api/yahoo-profile/:ticker',
      'GET /api/yahoo/*',
      'GET /api/yahoo2/*',
      'GET /health',
      'GET /share-data/:token',
      'GET /share/:token',
      'PATCH /api/admin/beta/:userId',
      'PATCH /api/admin/users/:userId/plan',
      'POST /api/admin/beta-allowlist',
      'POST /api/admin/blog',
      'POST /api/admin/blog/:id/notify',
      'POST /api/admin/force-asset-price',
      'POST /api/admin/run-snapshots',
      'POST /api/analyze-csv',
      'POST /api/analyze-earnings',
      'POST /api/assets',
      'POST /api/contact',
      'POST /api/log-error',
      'POST /api/log-import',
      'POST /api/parse-freeform',
      'POST /api/portfolio-chat',
      'POST /api/score-portfolio',
      'POST /api/ticker-mappings',
      'POST /api/validate-import',
      'POST /webhooks/notify',
    ]);
    expect(contract).toHaveLength(41);
  });
});
