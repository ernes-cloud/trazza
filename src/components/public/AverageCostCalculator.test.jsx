import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import es from '@/i18n/locales/es.public.json';
import en from '@/i18n/locales/en.public.json';
import AverageCostCalculator from './AverageCostCalculator';

/**
 * Lo que se pinta tiene que coincidir con lo que se calcula: un aviso con la
 * clave i18n en crudo o un resultado que desaparece al cerrar la posición.
 */

const render = (initialRows) => renderToStaticMarkup(
  <MemoryRouter>
    <AverageCostCalculator initialRows={initialRows} />
  </MemoryRouter>,
);

const BUY_10 = { type: 'buy', qty: '10', price: '50', fee: '2' };

describe('AverageCostCalculator — avisos y resultado de las ventas', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es }, en: { translation: en } },
    });
  });

  it('las claves de los avisos existen en español e inglés (no se pinta "avg_calc.invalid")', () => {
    for (const messages of [es, en]) {
      for (const key of ['invalid', 'oversold', 'r_closed']) {
        expect(messages.avg_calc[key], key).toBeTypeOf('string');
        expect(messages.avg_calc[key].length, key).toBeGreaterThan(10);
      }
    }
  });

  it('una fila recién añadida y vacía no salta como error', () => {
    const html = render([BUY_10, { type: 'buy', qty: '', price: '', fee: '' }]);
    expect(html).not.toContain('avg_calc.invalid');
    expect(html).not.toContain(es.avg_calc.invalid);
    expect(html).toContain(es.avg_calc.r_avg);
  });

  it('al cerrar la posición se sigue viendo el resultado de las ventas', () => {
    const html = render([BUY_10, { type: 'sell', qty: '10', price: '61', fee: '1' }]);
    expect(html).toContain(es.avg_calc.r_closed);
    expect(html).toContain(es.avg_calc.r_realized);
    expect(html).toContain('107,00');
    expect(html).not.toContain(es.avg_calc.r_empty);
  });

  it('con la comisión por encima del importe (sold < 0) el resultado negativo también se ve', () => {
    const html = render([{ type: 'buy', qty: '20', price: '50', fee: '2' }, { type: 'sell', qty: '5', price: '60', fee: '400' }]);
    expect(html).toContain(es.avg_calc.r_realized);
    expect(html).toContain('350,50');
    expect(html).toContain(es.avg_calc.r_avg);
  });

  it('sin operaciones válidas, el mensaje es el de «añade una compra»', () => {
    const html = render([{ type: 'buy', qty: '', price: '', fee: '' }]);
    expect(html).toContain(es.avg_calc.r_empty);
    expect(html).not.toContain(es.avg_calc.r_realized);
  });
});
