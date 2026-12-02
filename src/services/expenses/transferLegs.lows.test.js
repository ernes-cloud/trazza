/**
 * P1-1c LOWs — patas excluidas de proyecto y FX; applyTransferMarks propaga error.
 */
import { describe, it, expect, vi } from 'vitest';
import { computeProjectSummary } from './goals.js';
import { detectForeignCurrencies } from './entries.js';

const matcherPath = './transferMatcher.js';
const { applyTransferMarks } = await import(matcherPath);

const PROJECT = 'pr111111-1111-4111-8111-111111111111';
const GROUP = 'tg111111-1111-4111-8111-111111111111';

describe('transfer legs — proyectos y FX', () => {
  it('computeProjectSummary ignora una pata con project_id', () => {
    const rows = [
      {
        id: 'leg',
        type: 'expense',
        category: 'travel',
        amount: 500,
        currency: 'EUR',
        entry_date: '2026-03-10',
        project_id: PROJECT,
        transfer_group_id: GROUP,
      },
      {
        id: 'real',
        type: 'expense',
        category: 'travel',
        amount: 40,
        currency: 'EUR',
        entry_date: '2026-03-11',
        project_id: PROJECT,
        transfer_group_id: null,
      },
    ];
    const s = computeProjectSummary(rows, { projectId: PROJECT });
    expect(s.spent).toBe(40);
    expect(s.count).toBe(1);
  });

  it('detectForeignCurrencies ignora una pata en USD', () => {
    const rows = [
      {
        id: 'usd-leg',
        currency: 'USD',
        transfer_group_id: GROUP,
      },
      {
        id: 'eur',
        currency: 'EUR',
        transfer_group_id: null,
      },
    ];
    expect(detectForeignCurrencies(rows, 'EUR')).toEqual([]);
  });
});

describe('applyTransferMarks — error de Supabase', () => {
  it('lanza cuando la respuesta trae error', async () => {
    const failing = {
      eq() { return failing; },
      then(resolve, reject) {
        return Promise.resolve({ data: null, error: { code: '42501' } }).then(resolve, reject);
      },
    };
    const supabase = {
      from: () => ({
        update: () => ({
          eq: () => failing,
          in: () => failing,
        }),
      }),
    };
    await expect(
      applyTransferMarks(supabase, {
        userId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        pairs: [{ savedId: 'sa111111-1111-4111-8111-111111111111', incomingId: 'in111111-1111-4111-8111-111111111111' }],
      }),
    ).rejects.toMatchObject({ code: '42501' });
  });
});
