import {
  splitCsvRecords,
  normalizeLabel,
  parseDmyDate,
  parseIsoDateTime,
  parseAmountWithDecimal,
} from './bankCsv.js';

function firstPhysicalLine(text) {
  let inQuote = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') inQuote = !inQuote;
    else if (!inQuote && (ch === '\n' || ch === '\r')) {
      const end = ch === '\r' && text[i + 1] === '\n' ? i : i;
      return text.slice(0, end).replace(/\r$/, '');
    }
  }
  return text;
}

export function sniffCsv(text) {
  const line = firstPhysicalLine(String(text ?? ''));
  const semi = (line.match(/;/g) || []).length;
  const comma = (line.match(/,/g) || []).length;
  const delimiter = semi >= comma ? ';' : ',';
  const records = splitCsvRecords(text, delimiter);
  const headers = (records[0] || []).map((h) => String(h).replace(/^\uFEFF/, '').trim());
  return { delimiter, headers };
}

function pickHeader(headers, aliases) {
  for (const h of headers) {
    if (aliases.includes(normalizeLabel(h))) return h;
  }
  return null;
}

export function suggestMapping(headers) {
  const date = pickHeader(headers, ['fecha', 'date']);
  const amount = pickHeader(headers, ['importe', 'amount']);
  const debit = pickHeader(headers, ['cargo', 'debit']);
  const credit = pickHeader(headers, ['abono', 'credit']);
  const concept = pickHeader(headers, ['concepto', 'description', 'descripcion', 'concept']);
  const currency = pickHeader(headers, ['divisa', 'currency', 'moneda']);

  const enish = headers.some((h) => ['date', 'amount', 'description', 'currency'].includes(normalizeLabel(h)));
  const decimalSeparator = enish ? '.' : ',';

  const mapping = {
    date,
    concept,
    currency,
    decimalSeparator,
  };
  if (debit || credit) {
    mapping.debit = debit;
    mapping.credit = credit;
  } else {
    mapping.amount = amount;
  }
  return mapping;
}

function colIndex(headers, name) {
  if (!name) return -1;
  const target = normalizeLabel(name);
  return headers.findIndex((h) => normalizeLabel(h) === target);
}

function unquoteCell(raw) {
  const s = String(raw ?? '').trim();
  if (s.startsWith('"') && s.endsWith('"')) {
    return s.slice(1, -1).replace(/""/g, '"');
  }
  return s;
}

function parseDate(raw) {
  const v = unquoteCell(raw);
  return parseDmyDate(v) || parseIsoDateTime(v);
}

function rowAmount(cells, mapping, headers) {
  const dec = mapping.decimalSeparator || ',';
  const amountIdx = colIndex(headers, mapping.amount);
  if (amountIdx >= 0) {
    const v = parseAmountWithDecimal(unquoteCell(cells[amountIdx]), dec);
    if (Number.isFinite(v)) return v;
  }
  const debitIdx = colIndex(headers, mapping.debit);
  const creditIdx = colIndex(headers, mapping.credit);
  if (debitIdx >= 0) {
    const raw = unquoteCell(cells[debitIdx]);
    if (raw !== '') {
      const v = parseAmountWithDecimal(raw, dec);
      if (Number.isFinite(v) && v !== 0) return -Math.abs(v);
    }
  }
  if (creditIdx >= 0) {
    const raw = unquoteCell(cells[creditIdx]);
    if (raw !== '') {
      const v = parseAmountWithDecimal(raw, dec);
      if (Number.isFinite(v) && v !== 0) return Math.abs(v);
    }
  }
  return NaN;
}

function isDataRow(cells, mapping, headers) {
  if (!cells.length || cells.every((c) => c === '')) return false;
  const joined = cells.join(' ').toLowerCase();
  if (/^saldo total/i.test(joined.trim())) return false;
  const dateIdx = colIndex(headers, mapping.date);
  const conceptIdx = colIndex(headers, mapping.concept);
  if (dateIdx < 0) return false;
  const dateRaw = cells[dateIdx];
  if (!dateRaw) return false;
  if (!parseDate(dateRaw)) return false;
  if (!Number.isFinite(rowAmount(cells, mapping, headers))) return false;
  if (conceptIdx >= 0 && !cells[conceptIdx] && !mapping.debit) return false;
  return true;
}

export function parseGenericCsv(text, mapping) {
  const delimiter = mapping.delimiter || ';';
  const records = splitCsvRecords(text, delimiter);
  if (!records.length) return { movements: [], errors: [] };

  const headers = records[0];
  const dateIdx = colIndex(headers, mapping.date);
  const conceptIdx = colIndex(headers, mapping.concept);
  const currencyIdx = colIndex(headers, mapping.currency);

  const movements = [];
  const errors = [];

  for (let i = 1; i < records.length; i += 1) {
    const cells = records[i];
    if (!cells.some((c) => c !== '')) continue;

    const rowNum = i + 1;
    if (!isDataRow(cells, mapping, headers)) {
      const rawDate = dateIdx >= 0 ? String(cells[dateIdx] ?? '').trim() : '';
      const maybeDate = rawDate ? parseDate(rawDate) : null;
      if (maybeDate && !Number.isFinite(rowAmount(cells, mapping, headers))) {
        errors.push({ row: rowNum, code: 'invalid_amount' });
      } else if (rawDate && !maybeDate && /[\d/\-]/.test(rawDate)) {
        errors.push({ row: rowNum, code: 'invalid_date' });
      }
      continue;
    }

    const date = parseDate(cells[dateIdx]);
    if (!date) {
      errors.push({ row: rowNum, code: 'invalid_date' });
      continue;
    }

    const amount = rowAmount(cells, mapping, headers);
    if (!Number.isFinite(amount)) continue;

    const merchant = conceptIdx >= 0 ? unquoteCell(cells[conceptIdx]) : '';
    const currency = currencyIdx >= 0
      ? String(cells[currencyIdx] ?? '').trim().toUpperCase()
      : 'EUR';

    movements.push({
      date,
      bookedDate: date,
      concept: merchant,
      detail: '',
      merchant,
      reference: null,
      kind: 'other',
      amount,
      fee: 0,
      currency: currency || 'EUR',
      balance: null,
      source: 'generic',
      raw: cells.join(delimiter),
    });
  }

  return { movements, errors };
}
