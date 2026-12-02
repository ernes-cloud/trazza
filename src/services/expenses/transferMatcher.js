/**
 * P1-1c — match transfer legs across bank accounts (pure + Supabase I/O).
 */
import Decimal from 'decimal.js';

const ALLOWED_KINDS = new Set(['transfer_in', 'transfer_out', 'topup', 'other']);
const MAX_DAY_DELTA = 3;

function normCurrency(c) {
  return String(c ?? '').trim().toUpperCase();
}

function accountPrefix(importKey) {
  if (importKey == null || importKey === '') return null;
  const seg = String(importKey).split('|')[0]?.trim();
  return seg || null;
}

function accountsDiffer(keyA, keyB) {
  const a = accountPrefix(keyA);
  const b = accountPrefix(keyB);
  if (!a || !b) return false;
  return a.toLowerCase() !== b.toLowerCase();
}

function dayDelta(isoA, isoB) {
  const a = new Date(`${String(isoA).split('T')[0]}T00:00:00.000Z`);
  const b = new Date(`${String(isoB).split('T')[0]}T00:00:00.000Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return Infinity;
  return Math.abs(Math.round((a - b) / 86400000));
}

function incomingType(row) {
  if (row.intent === 'expense' || row.intent === 'income') return row.intent;
  if (row.intent === 'ignore') {
    return Number(row.movement?.amount) >= 0 ? 'income' : 'expense';
  }
  return null;
}

function amountsMatch(movementAmount, savedAmount) {
  try {
    return new Decimal(movementAmount).abs().eq(new Decimal(savedAmount).abs());
  } catch {
    return false;
  }
}

function isCandidate(incoming, saved) {
  if (!incoming || !saved) return false;
  if (incoming.user_id !== saved.user_id) return false;

  const inType = incomingType(incoming);
  if (!inType || inType === saved.type) return false;

  if (normCurrency(incoming.movement?.currency) !== normCurrency(saved.currency)) return false;
  if (!amountsMatch(incoming.movement?.amount, saved.amount)) return false;

  const inDate = incoming.movement?.date;
  const savedDate = (saved.entry_date || '').split('T')[0];
  if (dayDelta(inDate, savedDate) > MAX_DAY_DELTA) return false;

  if (!accountsDiffer(incoming.import_key, saved.import_key)) return false;
  if (saved.source !== 'bank_import') return false;
  if (saved.category !== 'other') return false;
  if (saved.transfer_group_id != null) return false;

  const kind = incoming.movement?.kind;
  if (!ALLOWED_KINDS.has(kind)) return false;
  if (kind === 'payroll' || saved.category === 'salary') return false;

  return true;
}

/**
 * @returns {{ pairs: { incomingIndex, savedId, markSavedOnly? }[], review: { incomingIndex, candidateSavedIds }[] }}
 */
export function findTransferPairs({ incoming = [], saved = [] }) {
  const pairs = [];
  const review = [];

  if (!incoming.length) return { pairs, review };

  const incomingCandidates = incoming.map((row) => ({
    row,
    savedIds: saved.filter((s) => isCandidate(row, s)).map((s) => s.id),
  }));

  const savedToIncoming = new Map();
  for (const { row, savedIds } of incomingCandidates) {
    for (const savedId of savedIds) {
      if (!savedToIncoming.has(savedId)) savedToIncoming.set(savedId, new Set());
      savedToIncoming.get(savedId).add(row.index);
    }
  }

  for (const { row, savedIds } of incomingCandidates) {
    if (savedIds.length >= 2) {
      review.push({ incomingIndex: row.index, candidateSavedIds: [...savedIds] });
      continue;
    }
    if (savedIds.length !== 1) continue;

    const savedId = savedIds[0];
    const incomingsForSaved = savedToIncoming.get(savedId);
    if (!incomingsForSaved || incomingsForSaved.size !== 1 || !incomingsForSaved.has(row.index)) {
      continue;
    }

    const entry = { incomingIndex: row.index, savedId };
    if (row.intent === 'ignore') entry.markSavedOnly = true;
    pairs.push(entry);
  }

  return { pairs, review };
}

export async function applyTransferMarks(supabase, { userId, pairs = [] }) {
  for (const pair of pairs) {
    const groupId = pair.groupId ?? crypto.randomUUID();
    const ids = pair.markSavedOnly
      ? [pair.savedId].filter(Boolean)
      : [pair.savedId, pair.incomingId].filter(Boolean);
    if (!ids.length) continue;

    let chain = supabase.from('expense_entries').update({ transfer_group_id: groupId });
    chain = ids.length === 1 ? chain.eq('id', ids[0]) : chain.in('id', ids);
    const { error } = await chain.eq('user_id', userId);
    if (error) throw error;
  }
}

export async function undoTransferGroup(supabase, { userId, groupId }) {
  await supabase
    .from('expense_entries')
    .update({ transfer_group_id: null })
    .eq('user_id', userId)
    .eq('transfer_group_id', groupId);
}
