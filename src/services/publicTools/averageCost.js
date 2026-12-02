/**
 * Precio medio de compra (coste medio ponderado) — PURO y testeado.
 *
 * Qué calcula: lo que te cuesta de verdad cada acción que tienes, con las
 * comisiones de compra dentro, y a qué precio tendrías que vender para
 * recuperar lo invertido.
 *
 * Qué NO es: el criterio fiscal. Hacienda mide cada venta contra las primeras
 * compras (FIFO) en acciones, ETF y fondos. Para la
 * declaración está /calculadora-plusvalias; aquí el precio medio sirve para
 * conocer tu coste real y entender la cifra que enseña el broker.
 *
 * La venta descuenta el coste al precio medio de ese momento: por eso vender no
 * cambia el precio medio, solo lo mueven las compras.
 */

const EPS = 1e-9;

/**
 * ¿Una fila recién añadida, sin ningún dato? No es un error todavía: el
 * formulario la pinta vacía y el usuario aún no ha escrito nada. La interfaz
 * las descarta antes de calcular (si no, «Añadir compra» mostraba el aviso de
 * operaciones incompletas al instante).
 */
export function isBlankRow(row) {
  return ['qty', 'price', 'fee'].every((field) => String(row[field] ?? '').trim() === '');
}

/**
 * @param {Array<{id: string, type: 'buy'|'sell', qty: number, price: number, fee?: number}>} rows
 * @returns {{
 *   shares: number, cost: number, average: number|null,
 *   realized: number, fees: number, bought: number, sold: number, soldQty: number,
 *   invalid: string[], oversold: Array<{id: string, missing: number}>
 * }}
 */
export function computeAverageCost(rows) {
  const invalid = [];
  const oversold = [];
  let shares = 0;
  let cost = 0;
  let realized = 0;
  let fees = 0;
  let bought = 0;
  let sold = 0;
  let soldQty = 0;

  for (const row of rows) {
    const qty = Number(row.qty);
    const price = Number(row.price);
    const fee = Number(row.fee ?? 0);
    const valid = Number.isFinite(qty) && qty > 0
      && Number.isFinite(price) && price >= 0
      && Number.isFinite(fee) && fee >= 0;
    if (!valid) {
      invalid.push(row.id);
      continue;
    }

    if (row.type === 'buy') {
      shares += qty;
      cost += qty * price + fee;
      bought += qty * price + fee;
      fees += fee;
    } else if (row.type === 'sell') {
      if (qty > shares + EPS) {
        oversold.push({ id: row.id, missing: qty - shares });
        continue;
      }
      const average = shares > 0 ? cost / shares : 0;
      realized += qty * (price - average) - fee;
      cost -= average * qty;
      shares -= qty;
      sold += qty * price - fee;
      soldQty += qty;
      fees += fee;
    } else {
      invalid.push(row.id);
      continue;
    }

    // Residuo de coma flotante al vender toda la posición.
    if (shares < EPS) {
      shares = 0;
      cost = 0;
    }
  }

  return {
    shares,
    cost,
    average: shares > 0 ? cost / shares : null,
    realized,
    fees,
    bought,
    sold,
    soldQty,
    invalid,
    oversold,
  };
}
