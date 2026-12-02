/**
 * Norma 43 (Cuaderno 43 AEB / CSB43) statement parser — expenses import.
 *
 * The Spanish banks' interchange format: flat text, fixed-width records of 80
 * characters. Records start with a 2-digit code: `11` opens an account block,
 * `22` is one movement (with `23` complementary concept lines and `24` foreign
 * currency equivalences hanging off it), `33` closes the block with the
 * reconciliation totals, and the optional `88` closes the file with a record
 * count.
 *
 * Unlike BBVA/Revolut exports, the file carries NO running balance per row:
 * the movement rows have no balance column at all (see the `22` layout), so
 * `auditRunningBalance` would always report "nothing to check" here. What the
 * format DOES carry is a per-account reconciliation footer (`33`) — debit
 * count/total, credit count/total, closing balance — and that is exactly what
 * `auditNorma43Statement` checks, per account block, so a multi-account file
 * cannot produce false mismatches at the account boundary.
 *
 * Output follows the shared `BankMovement` contract (see bbvaParser.js):
 * `date` is the VALUE date (when the money moved), `bookedDate` the operation
 * date, amounts signed (Debe negative, Haber positive), `balance: null` — the
 * per-row balance simply does not exist in this format — and `source: 'norma43'`.
 */

import { collapseSpaces, normalizeLabel } from './bankCsv.js';

export class Norma43ParseError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'Norma43ParseError';
    this.code = code;
  }
}

/** ISO 4217 numeric → alpha-3, for the codes Spanish banks actually print. */
const NUMERIC_CURRENCIES = {
  '978': 'EUR', '840': 'USD', '826': 'GBP', '756': 'CHF', '392': 'JPY',
  '124': 'CAD', '036': 'AUD', '752': 'SEK', '578': 'NOK', '208': 'DKK',
  '985': 'PLN',
};

/** Readable Spanish label per AEB common concept (`22` positions 23-24). */
const COMMON_CONCEPT_LABELS = {
  '01': 'Alta / reactivación de operación',
  '02': 'Anulación',
  '03': 'Recibo domiciliado',
  '04': 'Transferencia',
  '05': 'Divisa extranjera',
  '06': 'Pago con talón',
  '07': 'Pago con cheque',
  '08': 'Abono con talón',
  '09': 'Abono con cheque',
  '10': 'Efectivo',
  '11': 'Cobro de efectos',
  '12': 'Tarjeta',
  '13': 'Devolución de impuestos',
  '14': 'Pago de impuestos',
  '15': 'Nómina',
  '16': 'Domiciliación competitiva',
  '17': 'Comisión o interés',
  '98': 'Operación sin facturación',
};

const RECORDES_RE = /^(11|22|23|24|33|88)/;

/** Days in each month; February resolved per year below. */
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Leap-year day count — the format prints two-digit years, so 2000 leaps. */
const daysInMonth = (year, month) => (month === 2 && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 29 : DAYS_IN_MONTH[month - 1]);

/**
 * 'AAMMDD' → 'YYYY-MM-DD' with the standard century pivot (>= 70 → 1900s).
 * Impossible months (13) and days (30 Feb, 31 Apr…) are rejected: a mangled
 * date in an expense statement would silently land in the wrong month of the
 * budget otherwise.
 */
function parseN43Date(raw) {
  if (!/^\d{6}$/.test(raw)) throw new Norma43ParseError(`Invalid Norma 43 date "${raw}"`, 'norma43_bad_date');
  const yy = Number(raw.slice(0, 2));
  const year = yy >= 70 ? 1900 + yy : 2000 + yy;
  const month = Number(raw.slice(2, 4));
  const day = Number(raw.slice(4, 6));
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Norma43ParseError(`Impossible Norma 43 date "${raw}"`, 'norma43_bad_date');
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** 14-digit fixed-point (12+2) → number. Anything non-numeric is a hard error. */
function parseN43Amount(raw) {
  if (!/^\d{14}$/.test(raw)) throw new Norma43ParseError(`Invalid Norma 43 amount "${raw}"`, 'norma43_bad_amount');
  return Number(raw) / 100;
}

/**
 * Debe/Haber key: '1' → negative (money out), '2' → positive. Any other
 * character must not reach the ledger — it would flip the sign of real money.
 */
function signOf(key) {
  if (key === '1') return -1;
  if (key === '2') return 1;
  throw new Norma43ParseError(`Invalid Norma 43 Debe/Haber key "${key}"`, 'norma43_bad_sign');
}

/**
 * Numeric currency code → alpha-3. Unknown codes pass through uppercase (a
 * bank we have not seen yet must not abort an otherwise fine statement) and an
 * empty field falls back to EUR — the currency of every Spanish bank we know.
 */
function currencyOf(raw) {
  if (!raw) return 'EUR';
  return NUMERIC_CURRENCIES[raw] ?? raw.toUpperCase();
}

/**
 * A line a bank or editor has right-trimmed still parses: pad to the standard
 * 80 and read the positions. Fields past the cut simply read as spaces.
 */
const normalizeLine = (line) => line.padEnd(80, ' ');

const slice = (line, from, to) => line.slice(from - 1, to);

/**
 * Drops sub-references that carry no information: runs of zeros ("000000000000")
 * or of spaces. What survives is joined with single spaces — a padded
 * `FACTURA-01      ` becomes clean text.
 */
function cleanReference(...parts) {
  const useful = parts
    .map((p) => collapseSpaces(p))
    .filter((p) => p !== '' && !/^0+$/.test(p));
  return useful.length > 0 ? useful.join(' ') : null;
}

/**
 * A record `23` contributes up to two text segments. Non-empty ones, spaces
 * collapsed, appended in file order — they feed `detail`, and the first one
 * becomes `merchant`.
 */
const segmentsOf = (conceptos23) => conceptos23
  .flatMap((c) => [c.concepto1, c.concepto2])
  .map((s) => collapseSpaces(s))
  .filter((s) => s !== '');

/**
 * One `22` + its hanging records resolved into a `BankMovement`.
 *
 * `concept` prefers the bank's readable label for the AEB common concept and
 * falls back to the movement's own text — a `99` (or a code we have not
 * mapped) tells the user nothing, the merchant text does.
 */
function resolveMovement(movement, account, currency) {
  const segments = segmentsOf(movement.concepts23 ?? []);
  const detail = segments.join(' ');
  const common = movement.common;
  const concept = COMMON_CONCEPT_LABELS[common] ?? segments[0] ?? '';

  let kind;
  const text = normalizeLabel(detail);
  const isBizum = text.includes('bizum');
  const negative = movement.amount < 0;

  if (common === '15') {
    kind = movement.amount > 0 ? 'payroll' : 'direct_debit';
  } else if (common === '03') {
    kind = 'direct_debit';
  } else if (common === '12') {
    kind = negative ? 'card' : 'card_refund';
  } else if (common === '17') {
    kind = negative ? 'fee' : 'fee_refund';
  } else if (common === '04') {
    kind = negative
      ? (isBizum ? 'bizum_out' : 'transfer_out')
      : (isBizum ? 'bizum_in' : 'transfer_in');
  } else if (isBizum) {
    kind = negative ? 'bizum_out' : 'bizum_in';
  } else {
    kind = 'other';
  }

  return {
    date: movement.valueDate,
    bookedDate: movement.opDate,
    concept,
    detail,
    merchant: segments[0] ?? null,
    reference: cleanReference(movement.ref1, movement.ref2),
    kind,
    amount: movement.amount,
    fee: 0,
    currency,
    balance: null,
    account,
    source: 'norma43',
    raw: movement.raw,
  };
}

/**
 * Parses one account block (`11…33`) once both rows are in hand — `33` closes
 * the block, so the full record list is available only then.
 */
function resolveBlock(header, movements, conceptos23ByMovement) {
  const account = `${header.entity}-${header.office}-${header.account}`;
  const currency = currencyOf(header.currency);
  return movements.map((movement, i) => resolveMovement(
    { ...movement, concepts23: conceptos23ByMovement.get(i) ?? [] },
    account,
    currency,
  ));
}

/**
 * Parses the statement file into `BankMovement[]` in FILE ORDER — the `33`
 * audit needs the rows as the bank wrote them, grouped per account.
 *
 * A `22` without a preceding `11` is a hard error (the account label would be
 * invented), a `11…33` block left open at EOF is one too (the reconciliation
 * footer is missing), and any line that does not start with a known record
 * code is one as well: silence would corrupt the ledger quietly.
 *
 * @returns {import('./bbvaParser.js').BankMovement[]}
 */
export function parseNorma43Statement(text) {
  if (!text || typeof text !== 'string' || text.trim() === '') {
    throw new Norma43ParseError('Empty Norma 43 statement', 'norma43_empty');
  }

  const lines = text.split(/\r\n|\n/)
    .filter((line) => line.trim() !== '')
    .map(normalizeLine);
  if (lines.length === 0) {
    throw new Norma43ParseError('Empty Norma 43 statement', 'norma43_empty');
  }

  const movements = [];

  /** State of the account block currently open. */
  let header = null;
  let blockMovements = [];
  let blockConcepts = new Map();

  const closeBlock = () => {
    if (!header) return;
    movements.push(...resolveBlock(header, blockMovements, blockConcepts));
    header = null;
    blockMovements = [];
    blockConcepts = new Map();
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!RECORDES_RE.test(line)) {
      throw new Norma43ParseError(`Unknown Norma 43 record "${line.slice(0, 10)}" (line ${i + 1})`, 'norma43_record_unknown');
    }
    const code = line.slice(0, 2);

    if (code === '11') {
      // A second `11` with a block open means the bank skipped the `33` of the
      // previous account — closing it silently would audit a block against a
      // footer that was never written. Same verdict as the audit.
      if (header) {
        throw new Norma43ParseError(`Norma 43 account block left open (line ${i + 1})`, 'norma43_unclosed_account');
      }
      header = {
        entity: slice(line, 3, 6).trim(),
        office: slice(line, 7, 10).trim(),
        account: slice(line, 11, 20).trim(),
        // Dates validate on read — an impossible one must not open the block.
        from: parseN43Date(slice(line, 21, 26)),
        to: parseN43Date(slice(line, 27, 32)),
        initialSign: slice(line, 33, 33),
        initialBalance: parseN43Amount(slice(line, 34, 47)) * signOf(slice(line, 33, 33)),
        currency: slice(line, 48, 50).trim(),
        raw: line,
      };
      blockMovements = [];
      blockConcepts = new Map();
    } else if (code === '22') {
      if (!header) {
        throw new Norma43ParseError(`Norma 43 movement without account header (line ${i + 1})`, 'norma22_without_account');
      }
      const movement = {
        opDate: parseN43Date(slice(line, 11, 16)),
        valueDate: parseN43Date(slice(line, 17, 22)),
        common: slice(line, 23, 24),
        own: slice(line, 25, 27).trim(),
        amount: parseN43Amount(slice(line, 29, 42)) * signOf(slice(line, 28, 28)),
        ref1: slice(line, 53, 64),
        ref2: slice(line, 65, 80),
        raw: line,
      };
      blockMovements.push(movement);
      blockConcepts.set(blockMovements.length - 1, []);
    } else if (code === '23') {
      if (blockMovements.length > 0) {
        blockConcepts.get(blockMovements.length - 1).push({
          code: slice(line, 3, 4),
          concepto1: slice(line, 5, 42),
          concepto2: slice(line, 43, 80),
        });
      }
      // A 23 with no movement before it is dangling chrome — ignored.
    } else if (code === '24') {
      // Foreign-currency equivalence: recognised and carried through without
      // touching the account's own amount or currency (spec: no conversion).
    } else if (code === '33') {
      if (!header) {
        throw new Norma43ParseError(`Norma 43 account footer without header (line ${i + 1})`, 'norma33_without_account');
      }
      header.footer = {
        account: slice(line, 3, 20).trim(),
        debitCount: slice(line, 21, 25),
        debitTotal: parseN43Amount(slice(line, 26, 39)),
        creditCount: slice(line, 40, 44),
        creditTotal: parseN43Amount(slice(line, 45, 58)),
        finalSign: slice(line, 59, 59),
        balance: parseN43Amount(slice(line, 60, 73)) * signOf(slice(line, 59, 59)),
        currency: slice(line, 74, 76).trim(),
        raw: line,
        lineIndex: i,
      };
      closeBlock();
    } else if (code === '88') {
      // Optional file terminator. Its record count is validated by the audit;
      // parsing itself must not depend on it (many banks omit it).
    }
  }

  if (header) {
    throw new Norma43ParseError('Norma 43 account block left open (missing 33 footer)', 'norma43_unclosed_account');
  }

  return movements;
}

/**
 * Reconciles every account block against ITS OWN `33` footer — the per-row
 * running balance the other parsers audit does not exist in Norma 43.
 *
 * Per block, six checks: debit count, debit total, credit count, credit total
 * (all ±0.005), the closing-balance identity `initial + Haber - Debe`, and the
 * account label agreeing between `11` and `33`. If the file carries a `88`,
 * the total record count (the `88` itself excluded) is checked too.
 *
 * Returns the same shape as `auditRunningBalance` so `BankImportDialog` can
 * treat both alike; `direction` is always `'asc'` — the file order IS the
 * ledger order here.
 *
 * @returns {{ ok:boolean, direction:'asc'|null, checked:number,
 *             mismatches:{index:number, expected:number|string, found:number|string, raw:string}[] }}
 */
export function auditNorma43Statement(text) {
  if (!text || typeof text !== 'string' || text.trim() === '') {
    throw new Norma43ParseError('Empty Norma 43 statement', 'norma43_empty');
  }

  const lines = text.split(/\r\n|\n/)
    .filter((line) => line.trim() !== '')
    .map(normalizeLine);
  if (lines.length === 0) {
    throw new Norma43ParseError('Empty Norma 43 statement', 'norma43_empty');
  }

  let checked = 0;
  const mismatches = [];
  let header = null;
  let blockRows = [];
  let sawEnd88 = false;

  // '018212340012345678' → '0182-1234-0012345678', the dashed label of `11`.
  const accountOf = (raw18) => `${raw18.slice(0, 4)}-${raw18.slice(4, 8)}-${raw18.slice(8, 18)}`;
  // A 0,00 entry has no amount to separate Debe from Haber: the count follows
  // the KEY (positions 28), never the sign of the amount.
  const totalOf = (rows, sign) => rows
    .filter((row) => row.sign === sign)
    .reduce((sum, row) => sum + Math.abs(row.amount), 0);
  const countOf = (rows, sign) => rows.filter((row) => row.sign === sign).length;

  const closeBlock = (footer) => {
    // (1)-(4): counts and totals as the bank counted them.
    const debitCount = countOf(blockRows, -1);
    const debitTotal = totalOf(blockRows, -1);
    const creditCount = countOf(blockRows, 1);
    const creditTotal = totalOf(blockRows, 1);
    const expectedCount = Number(footer.debitCount);
    const foundDebitTotal = Number(footer.debitTotal.toFixed(2));
    const expectedCreditCount = Number(footer.creditCount);
    const foundCreditTotal = Number(footer.creditTotal.toFixed(2));

    if (expectedCount !== debitCount) {
      mismatches.push({
        index: footer.lineIndex,
        expected: debitCount,
        found: expectedCount,
        raw: footer.raw,
      });
    }
    if (Math.abs(foundDebitTotal - debitTotal) > 0.005) {
      mismatches.push({
        index: footer.lineIndex,
        expected: Number(debitTotal.toFixed(2)),
        found: foundDebitTotal,
        raw: footer.raw,
      });
    }
    if (expectedCreditCount !== creditCount) {
      mismatches.push({
        index: footer.lineIndex,
        expected: creditCount,
        found: expectedCreditCount,
        raw: footer.raw,
      });
    }
    if (Math.abs(foundCreditTotal - creditTotal) > 0.005) {
      mismatches.push({
        index: footer.lineIndex,
        expected: Number(creditTotal.toFixed(2)),
        found: foundCreditTotal,
        raw: footer.raw,
      });
    }

    // (5): the balance identity, signed.
    const expectedBalance = header.initialBalance + creditTotal - debitTotal;
    if (Math.abs(footer.balance - expectedBalance) > 0.005) {
      mismatches.push({
        index: footer.lineIndex,
        expected: Number(expectedBalance.toFixed(2)),
        found: Number(footer.balance.toFixed(2)),
        raw: footer.raw,
      });
    }

    // (6): `33` must close the account `11` opened — accepting both the bare
    // 18-char label the banks print and the dashed form `accountOf` produces.
    if (footer.account !== `${header.entity}${header.office}${header.account}`
      && footer.account !== accountOf(`${header.entity}${header.office}${header.account}`)) {
      mismatches.push({
        index: footer.lineIndex,
        expected: `${header.entity}${header.office}${header.account}`,
        found: footer.account,
        raw: footer.raw,
      });
    }

    checked += 6;
    header = null;
    blockRows = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!RECORDES_RE.test(line)) {
      throw new Norma43ParseError(`Unknown Norma 43 record "${line.slice(0, 10)}" (line ${i + 1})`, 'norma43_record_unknown');
    }
    const code = line.slice(0, 2);

    if (code === '11') {
      if (header) {
        throw new Norma43ParseError(`Norma 43 account block left open (line ${i + 1})`, 'norma43_unclosed_account');
      }
      header = {
        entity: slice(line, 3, 6).trim(),
        office: slice(line, 7, 10).trim(),
        account: slice(line, 11, 20).trim(),
        initialBalance: parseN43Amount(slice(line, 34, 47)) * signOf(slice(line, 33, 33)),
        raw: line,
      };
      blockRows = [];
    } else if (code === '22') {
      if (!header) {
        throw new Norma43ParseError(`Norma 43 movement without account header (line ${i + 1})`, 'norma22_without_account');
      }
      blockRows.push({
        sign: signOf(slice(line, 28, 28)),
        amount: parseN43Amount(slice(line, 29, 42)) * signOf(slice(line, 28, 28)),
      });
    } else if (code === '23' || code === '24') {
      // No ledger effect.
    } else if (code === '33') {
      if (!header) {
        throw new Norma43ParseError(`Norma 43 account footer without header (line ${i + 1})`, 'norma33_without_account');
      }
      closeBlock({
        debitCount: slice(line, 21, 25),
        debitTotal: parseN43Amount(slice(line, 26, 39)),
        creditCount: slice(line, 40, 44),
        creditTotal: parseN43Amount(slice(line, 45, 58)),
        balance: parseN43Amount(slice(line, 60, 73)) * signOf(slice(line, 59, 59)),
        account: slice(line, 3, 20).trim(),
        raw: line,
        lineIndex: i,
      });
    } else if (code === '88') {
      sawEnd88 = true;
      // Six digits, exactly: six spaces would silently become 0 and pass the
      // count check against a truncated file.
      if (!/^\d{6}$/.test(slice(line, 21, 26))) {
        throw new Norma43ParseError(`Invalid Norma 43 record count "${slice(line, 21, 26)}"`, 'norma43_bad_record_count');
      }
      const declared = Number(slice(line, 21, 26));
      // Excluding the `88` itself: lines.length - 1.
      if (declared !== lines.length - 1) {
        mismatches.push({
          index: i,
          expected: lines.length - 1,
          found: declared,
          raw: line,
        });
      }
      checked += 1;
    }
  }

  if (header) {
    throw new Norma43ParseError('Norma 43 account block left open (missing 33 footer)', 'norma43_unclosed_account');
  }

  // A file that never reached a 33 or 88 has nothing auditable.
  if (checked === 0 && !sawEnd88 && lines.length > 0) {
    throw new Norma43ParseError('Norma 43 statement has no account footer to reconcile', 'norma43_no_footer');
  }

  return { ok: mismatches.length === 0, direction: 'asc', checked, mismatches };
}
