import { describe, it, expect, vi } from 'vitest';

const completionCreate = vi.hoisted(() => vi.fn(async () => {
  const err = new Error('geo blocked');
  err.status = 403;
  throw err;
}));
const getGroq = vi.hoisted(() => vi.fn(() => ({
  chat: {
    completions: {
      create: completionCreate,
    },
  },
})));

vi.mock('../lib/groqClient.js', () => ({ getGroq }));
vi.mock('../lib/groqJson.js', () => ({ groqJsonCall: vi.fn() }));
vi.mock('../lib/logBuffer.js', () => ({ addLog: vi.fn() }));
vi.mock('../lib/visionImages.js', () => ({
  sanitiseImages: (images) => (Array.isArray(images) ? images : []),
}));
vi.mock('../lib/groqModels.js', () => ({
  TEXT_MODEL: 'text-model',
  TEXT_FALLBACK_MODEL: 'text-fallback',
  VISION_MODEL: 'vision-model',
  hasVisionModel: () => true,
}));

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

describe('parseFreeform vision 403 mapping (m-4)', () => {
  it('returns AI_REGION_BLOCKED with code when all vision calls fail with 403', async () => {
    const req = {
      body: {
        images: ['data:image/png;base64,AAAA'],
      },
      incrementUsage: vi.fn(async () => {}),
    };
    const res = makeRes();

    await parseFreeform(req, res);

    expect(getGroq).toHaveBeenCalled();
    expect(completionCreate).toHaveBeenCalledTimes(1);
    expect(req.incrementUsage).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({
      error: 'AI_REGION_BLOCKED',
      code: 'AI_REGION_BLOCKED',
    });
  });
});
