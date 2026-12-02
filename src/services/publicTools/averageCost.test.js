import { describe, it, expect } from 'vitest';
import { computeAverageCost, isBlankRow } from './averageCost';

let n = 0;
const buy = (qty, price, fee = 0) => ({ id: `b${++n}`, type: 'buy', qty, price, fee });
const sell = (qty, price, fee = 0) => ({ id: `s${++n}`, type: 'sell', qty, price, fee });

describe('computeAverageCost — precio medio con comisiones', () => {
  it('una compra: la comisión de compra entra en el precio medio', () => {
    const r = computeAverageCost([buy(10, 50, 2)]);
    expect(r.shares).toBe(10);
    expect(r.cost).toBeCloseTo(502, 6);
    expect(r.average).toBeCloseTo(50.2, 6);
    expect(r.fees).toBe(2);
  });

  it('varias compras: media ponderada por acciones, no media de precios', () => {
    // 20×50+2 = 1.002 € y 10×62+2 = 622 € → 1.624 € entre 30 acciones.
    const r = computeAverageCost([buy(20, 50, 2), buy(10, 62, 2)]);
    expect(r.shares).toBe(30);
    expect(r.cost).toBeCloseTo(1624, 6);
    expect(r.average).toBeCloseTo(54.133333, 5);
  });

  it('vender no cambia el precio medio: solo reduce posición y coste', () => {
    const r = computeAverageCost([buy(20, 50, 2), buy(10, 62, 2), sell(6, 70, 1)]);
    expect(r.shares).toBe(24);
    expect(r.average).toBeCloseTo(1624 / 30, 6);
    expect(r.cost).toBeCloseTo((1624 / 30) * 24, 6);
    // Realizado con coste medio: 6×(70 − 54,1333) − 1 = 94,20 €
    expect(r.realized).toBeCloseTo(94.2, 2);
    expect(r.sold).toBeCloseTo(419, 6);
  });

  it('vender toda la posición deja cero acciones y sin precio medio', () => {
    const r = computeAverageCost([buy(10, 50, 2), sell(10, 61, 1)]);
    expect(r.shares).toBe(0);
    expect(r.cost).toBe(0);
    expect(r.average).toBeNull();
    expect(r.realized).toBeCloseTo(10 * (61 - 50.2) - 1, 6);
  });

  it('el residuo de coma flotante no deja una acción fantasma', () => {
    const r = computeAverageCost([buy(0.1, 10), buy(0.2, 10), sell(0.3, 12)]);
    expect(r.shares).toBe(0);
    expect(r.average).toBeNull();
  });

  it('marca las ventas por encima de la posición y no las aplica', () => {
    const s = sell(12, 60, 0);
    const r = computeAverageCost([buy(10, 50), s]);
    expect(r.oversold).toEqual([{ id: s.id, missing: 2 }]);
    expect(r.shares).toBe(10);
    expect(r.average).toBeCloseTo(50, 6);
  });

  it('una venta antes de comprar también queda fuera', () => {
    const s = sell(5, 60);
    const r = computeAverageCost([s, buy(5, 40)]);
    expect(r.oversold).toHaveLength(1);
    expect(r.average).toBeCloseTo(40, 6);
  });

  it('descarta filas con cantidad cero, precio negativo o comisión negativa', () => {
    const zero = buy(0, 50);
    const badPrice = buy(5, -1);
    const badFee = buy(5, 10, -2);
    const nan = buy(Number.NaN, 10);
    const r = computeAverageCost([zero, badPrice, badFee, nan, buy(5, 10, 1)]);
    expect(r.invalid).toEqual([zero.id, badPrice.id, badFee.id, nan.id]);
    expect(r.shares).toBe(5);
    expect(r.average).toBeCloseTo(10.2, 6);
  });

  it('un tipo desconocido se descarta en vez de contarse como venta', () => {
    const weird = { id: 'x', type: 'transfer', qty: 5, price: 10 };
    const r = computeAverageCost([buy(5, 10), weird]);
    expect(r.invalid).toEqual(['x']);
    expect(r.shares).toBe(5);
  });

  it('sin filas devuelve una posición vacía', () => {
    expect(computeAverageCost([])).toMatchObject({ shares: 0, cost: 0, average: null, fees: 0 });
  });
});

describe('computeAverageCost — ventas y filas sin rellenar', () => {
  it('cuenta la cantidad vendida (soldQty) aunque se cierre la posición', () => {
    const r = computeAverageCost([buy(10, 50, 2), sell(10, 61, 1)]);
    expect(r.soldQty).toBe(10);
    expect(r.average).toBeNull();
    expect(r.realized).toBeCloseTo(107, 6);
  });

  it('mantiene el resultado aunque la comisión supere el importe de la venta (sold < 0)', () => {
    // 5×60 = 300 € de importe y 400 € de comisión: el neto cobrado es negativo,
    // pero la venta sí se aplica y su resultado debe verse.
    const r = computeAverageCost([buy(20, 50, 2), sell(5, 60, 400)]);
    expect(r.soldQty).toBe(5);
    expect(r.sold).toBeCloseTo(-100, 6);
    expect(r.shares).toBe(15);
    expect(r.realized).toBeCloseTo(5 * (60 - 50.1) - 400, 6); // 50,1 € de media: 1.002 € / 20
  });

  it('sin ventas, soldQty es 0', () => {
    expect(computeAverageCost([buy(10, 50)]).soldQty).toBe(0);
  });
});

describe('isBlankRow', () => {
  it('una fila recién añadida (todo vacío) no es un error, es una fila esperando datos', () => {
    expect(isBlankRow({ type: 'buy', qty: '', price: '', fee: '' })).toBe(true);
    expect(isBlankRow({ type: 'sell', qty: ' ', price: null, fee: undefined })).toBe(true);
  });

  it('en cuanto hay un dato, la fila cuenta (y si está incompleta, se marca)', () => {
    expect(isBlankRow({ type: 'buy', qty: '10', price: '', fee: '' })).toBe(false);
    expect(isBlankRow({ type: 'buy', qty: '', price: '50', fee: '' })).toBe(false);
    expect(isBlankRow({ type: 'buy', qty: '', price: '', fee: '2' })).toBe(false);
  });
});
