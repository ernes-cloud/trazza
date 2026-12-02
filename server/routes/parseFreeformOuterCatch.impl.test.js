import { describe, it, expect, vi } from 'vitest';

const groqJsonCall = vi.hoisted(() => vi.fn(async () => ({ transactions: [] })));

vi.mock('../lib/groqJson.js', () => ({ groqJsonCall }));
vi.mock('../lib/logBuffer.js', () => ({ addLog: vi.fn() }));

import { parseFreeform } from './parseFreeform.js';

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeReqWithIncrementFailure(status) {
  return {
    body: {
      text: '01/01/2026 Compra ETF global',
    },
    incrementUsage: vi.fn(async () => {
      const err = new Error('usage increment failed');
      err.status = status;
      throw err;
    }),
  };
}

describe('parseFreeform outer catch status mapping (m-4)', () => {
  it('maps incrementUsage status=429 to AI_OVERLOADED', async () => {
    const req = makeReqWithIncrementFailure(429);
    const res = makeRes();

    await parseFreeform(req, res);

    expect(groqJsonCall).toHaveBeenCalled();
    expect(req.incrementUsage).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({
      error: 'AI_OVERLOADED',
      code: 'AI_OVERLOADED',
    });
  });

  it('maps incrementUsage status=403 to AI_REGION_BLOCKED', async () => {
    const req = makeReqWithIncrementFailure(403);
    const res = makeRes();

    await parseFreeform(req, res);

    expect(groqJsonCall).toHaveBeenCalled();
    expect(req.incrementUsage).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({
      error: 'AI_REGION_BLOCKED',
      code: 'AI_REGION_BLOCKED',
    });
  });
});
