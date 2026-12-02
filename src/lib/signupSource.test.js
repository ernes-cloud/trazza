import { describe, it, expect, beforeEach } from 'vitest';
import {
  normalizePath, referrerHost, buildFirstTouch, classifySignupSource,
  captureFirstTouch, notePublicPage, currentSignupSource, _resetSignupSourceState,
} from './signupSource.js';

describe('normalizePath', () => {
  it('quita query y hash y la barra final', () => {
    expect(normalizePath('/blog/twr/?x=1#a')).toBe('/blog/twr');
    expect(normalizePath('/')).toBe('/');
  });
  it('nunca guarda el token de una cartera compartida', () => {
    expect(normalizePath('/share/96388742-3b45-490b-a29c-23b68a216f4a')).toBe('/share');
  });
  it('agrupa toda la app', () => {
    expect(normalizePath('/app/brokers')).toBe('/app');
  });
});

describe('referrerHost', () => {
  it('solo el dominio, sin www ni la ruta', () => {
    expect(referrerHost('https://www.google.es/search?q=trazza')).toBe('google.es');
    expect(referrerHost('https://old.reddit.com/r/SpainFIRE/comments/abc')).toBe('old.reddit.com');
  });
  it('la propia web y los valores raros no cuentan como origen', () => {
    expect(referrerHost('https://trazza.cloud/blog')).toBeNull();
    expect(referrerHost('https://www.trazza.cloud/')).toBeNull();
    expect(referrerHost('')).toBeNull();
    expect(referrerHost('no es una url')).toBeNull();
  });
});

describe('buildFirstTouch', () => {
  it('anota la página de entrada, el origen y las UTM saneadas', () => {
    expect(buildFirstTouch({
      href: 'https://trazza.cloud/calculadora-fire?utm_source=newsletter&utm_campaign=oct<script>',
      referrer: 'https://www.rankia.com/foros/x',
    })).toEqual({ landing: '/calculadora-fire', ref: 'rankia.com', utm_source: 'newsletter', utm_campaign: 'octscript' });
  });
  it('sin URL válida no revienta', () => {
    expect(buildFirstTouch({ href: 'basura' })).toEqual({ landing: '/', ref: null });
  });
});

describe('classifySignupSource', () => {
  it.each([
    [null, 'unknown'],
    [{ landing: '/', ref: null, utm_source: 'x' }, 'campaign'],
    [{ landing: '/blog/twr', ref: 'google.es' }, 'search'],
    [{ landing: '/', ref: 'duckduckgo.com' }, 'search'],
    [{ landing: '/share', ref: 't.co' }, 'social'],
    [{ landing: '/', ref: 'old.reddit.com' }, 'social'],
    [{ landing: '/', ref: 'l.facebook.com' }, 'social'],
    [{ landing: '/', ref: 'alternativeto.net' }, 'referral'],
    [{ landing: '/share', ref: null }, 'share'],
    [{ landing: '/blog/coste-medio-vs-fifo-hacienda', ref: null }, 'blog'],
    [{ landing: '/calculadora-dividendos', ref: null }, 'tools'],
    [{ landing: '/', ref: null }, 'direct'],
  ])('%j → %s', (source, channel) => {
    expect(classifySignupSource(source)).toBe(channel);
  });
});

describe('estado en memoria', () => {
  beforeEach(() => _resetSignupSourceState());

  it('guarda la primera página y la última pública antes de registrarse', () => {
    captureFirstTouch({ location: { href: 'https://trazza.cloud/blog/twr' }, document: { referrer: 'https://www.google.com/' } });
    notePublicPage('/blog/twr');
    notePublicPage('/calculadora-fire');
    notePublicPage('/auth');
    expect(currentSignupSource('es-ES')).toEqual({ landing: '/blog/twr', ref: 'google.com', last_page: '/calculadora-fire', lang: 'es-ES' });
  });

  it('la primera visita no se pisa con navegaciones posteriores', () => {
    captureFirstTouch({ location: { href: 'https://trazza.cloud/' }, document: { referrer: '' } });
    captureFirstTouch({ location: { href: 'https://trazza.cloud/blog' }, document: { referrer: 'https://google.com' } });
    expect(currentSignupSource()).toEqual({ landing: '/', ref: null });
  });
});
