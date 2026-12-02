import { describe, it, expect } from 'vitest';
import { parseAccessLine, classifyRequest, aggregateDailyVisits } from './visitLog.js';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const line = (ip, when, path, { status = 200, ua = CHROME, method = 'GET' } = {}) =>
  `${ip} - - [${when} +0000] "${method} ${path} HTTP/2.0" ${status} 1234 "https://trazza.cloud/" "${ua}"`;

describe('parseAccessLine', () => {
  it('lee el formato combined de nginx y pasa la fecha a ISO', () => {
    expect(parseAccessLine(line('1.2.3.4', '03/Oct/2026:01:48:37', '/assets/index-ab12.js'))).toEqual({
      ip: '1.2.3.4', day: '2026-10-03', method: 'GET', path: '/assets/index-ab12.js', status: 200, ua: CHROME,
    });
  });

  it('devuelve null con una línea rota', () => {
    expect(parseAccessLine('basura')).toBeNull();
    expect(parseAccessLine('')).toBeNull();
  });
});

describe('classifyRequest', () => {
  const e = (path, opts) => parseAccessLine(line('1.2.3.4', '03/Oct/2026:10:00:00', path, opts));

  it('una IP que descarga el JS de la app es un visitante', () => {
    expect(classifyRequest(e('/assets/index-ab12.js'))).toBe('visitor');
  });

  it('la portada sola NO cuenta: casi todo lo que la pide son bots', () => {
    expect(classifyRequest(e('/'))).toBeNull();
  });

  it('las llamadas de la app abierta cuentan como uso', () => {
    expect(classifyRequest(e('/api/yahoo/v8/finance/chart/AAPL?range=1d'))).toBe('app');
    expect(classifyRequest(e('/api/score-portfolio'))).toBe('app');
  });

  it('descarta bots, errores, otros métodos y las IPs del propio servidor', () => {
    expect(classifyRequest(e('/assets/index-ab12.js', { ua: 'Googlebot/2.1' }))).toBeNull();
    expect(classifyRequest(e('/assets/index-ab12.js', { ua: 'curl/8.5.0' }))).toBeNull();
    expect(classifyRequest(e('/assets/index-ab12.js', { status: 404 }))).toBeNull();
    expect(classifyRequest(e('/api/log-import', { method: 'POST' }))).toBeNull();
    expect(classifyRequest(e('/assets/index-ab12.js'), { ignoreIps: ['1.2.3.4'] })).toBeNull();
  });
});

describe('aggregateDailyVisits', () => {
  const LINES = [
    line('1.1.1.1', '02/Oct/2026:23:00:00', '/assets/index-a.js'),
    line('1.1.1.1', '03/Oct/2026:09:00:00', '/assets/index-a.js'),
    line('1.1.1.1', '03/Oct/2026:09:00:01', '/assets/vendor-b.js'), // misma IP, mismo día
    line('2.2.2.2', '03/Oct/2026:12:00:00', '/assets/index-a.js'),
    line('2.2.2.2', '03/Oct/2026:12:01:00', '/api/yahoo/v7/finance/quote?symbols=MSFT'),
    line('3.3.3.3', '03/Oct/2026:13:00:00', '/', { ua: 'Mozilla/5.0 (compatible; bingbot/2.0)' }),
  ];

  it('cuenta IPs DISTINTAS por día y tipo', () => {
    expect(aggregateDailyVisits(LINES)).toEqual({
      '2026-10-02': { visitors: 1, appUsers: 0 },
      '2026-10-03': { visitors: 2, appUsers: 1 },
    });
  });

  it('puede saltarse el primer día, que suele estar a medias por la rotación', () => {
    expect(Object.keys(aggregateDailyVisits(LINES, { skipFirstDay: true }))).toEqual(['2026-10-03']);
  });
});
