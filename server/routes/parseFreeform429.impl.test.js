import { describe, it, expect, vi } from 'vitest';

const groqJsonCall = vi.hoisted(() => vi.fn(async () => {
  const err = new Error('rate limited');
  err.status = 429;
  throw err;
}));

vi.mock('../lib/groqJson.js', () => ({ groqJsonCall }));
vi.mock('../lib/logBuffer.js', () => ({ addLog: vi.fn() }));

import { parseFreeform } from './parseFreeform.js';

function makeRes() {
  const res = {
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
  return res;
}

describe('parseFreeform rate limit contract (m-5)', () => {
  it('returns AI_OVERLOADED when every text chunk fails with 429', async () => {
    const req = {
      body: {
        text: Array.from({ length: 120 }, (_, i) => `01/01/2026 Compra Fondo Global ${i + 1}`).join('\n'),
      },
      incrementUsage: vi.fn(async () => {}),
    };
    const res = makeRes();

    await parseFreeform(req, res);

    expect(groqJsonCall).toHaveBeenCalled();
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({
      error: 'AI_OVERLOADED',
      code: 'AI_OVERLOADED',
    });
  });
});
