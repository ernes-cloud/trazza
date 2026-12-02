import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import http from 'node:http';

const requireAdmin = vi.hoisted(() => vi.fn(async () => ({ id: 'admin-1' })));

vi.mock('./lib/requireUser.js', () => ({
  requireUser: vi.fn(async () => ({ id: 'u1' })),
}));
vi.mock('./lib/requireAdmin.js', () => ({ requireAdmin }));
vi.mock('./lib/adminSupabase.js', () => ({
  supabaseAdmin: {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: { id: 'admin-1' } }, error: null })),
      admin: {
        listUsers: vi.fn(async () => ({ data: { users: [] }, error: null })),
      },
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({ data: { plan: 'admin' }, error: null })),
          order: vi.fn(() => ({
            limit: vi.fn(async () => ({ data: [], error: null })),
          })),
          gte: vi.fn(async () => ({ count: 0, error: null })),
        })),
        order: vi.fn(() => ({
          limit: vi.fn(async () => ({ data: [], error: null })),
        })),
      })),
      upsert: vi.fn(() => ({
        select: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({ data: null, error: null })),
        })),
      })),
    })),
  },
}));
vi.mock('./routes/rateLimiter.js', () => ({
  withRateLimit: () => (_req, _res, next) => next(),
  PLAN_LIMITS: {},
  AI_LIMITS: {},
}));
vi.mock('./lib/groqClient.js', () => ({
  getGroq: vi.fn(() => ({ chat: { completions: { create: vi.fn() } } })),
}));
vi.mock('./lib/emailTransport.js', () => ({
  sendEmail: vi.fn(async () => ({ ok: true })),
}));
vi.mock('./lib/logBuffer.js', () => ({ addLog: vi.fn() }));
vi.mock('./jobs/notificationCron.js', () => ({ startNotificationCron: vi.fn() }));
vi.mock('./jobs/portfolioSnapshots.js', () => ({ startPortfolioSnapshotsCron: vi.fn() }));
vi.mock('./jobs/weeklyReport.js', () => ({ startWeeklyReportCron: vi.fn() }));
vi.mock('./jobs/siteVisits.js', () => ({ startSiteVisitsCron: vi.fn() }));
vi.mock('./jobs/activationEmail.js', () => ({ startActivationEmailCron: vi.fn() }));

import { createApp } from './app.js';

function listen(app) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((r, j) => server.close((e) => (e ? j(e) : r()))),
      });
    });
    server.on('error', reject);
  });
}

async function jsonReq(baseUrl, reqPath, opts = {}) {
  const res = await fetch(`${baseUrl}${reqPath}`, {
    ...opts,
    headers: {
      Authorization: 'Bearer admin',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...opts.headers,
    },
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* ignore */ }
  return { status: res.status, body };
}

describe('adminBetaQueryValidation.impl', () => {
  let harness;

  beforeAll(async () => {
    harness = await listen(createApp());
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('GET /api/admin/beta?status[]=x returns 400 (not 500)', async () => {
    const { status, body } = await jsonReq(harness.baseUrl, '/api/admin/beta?status[]=x');
    expect(status).toBe(400);
    expect(body).toEqual({ error: 'Invalid query' });
  });

  it('POST /api/admin/beta-allowlist with value:5 returns 400', async () => {
    const { status, body } = await jsonReq(harness.baseUrl, '/api/admin/beta-allowlist', {
      method: 'POST',
      body: JSON.stringify({ type: 'domain', value: 5 }),
    });
    expect(status).toBe(400);
    expect(body).toEqual({ error: 'value is required' });
  });
});
