import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cardImageSchema } from '../../src/lib/schema';
import { validateCardImages } from '../validate-data';
import { extractCandidates, imageSize, resolveUrl, shapeOk, urlLooksBad } from './extract';
import { isIssuerHost } from './hosts';
import { checkImage, discoverCard, parseCommons, type Net } from './pipeline';
import { buildProposals } from './submit';

const fx = (n: string) => readFileSync(join(process.cwd(), 'scripts/images/fixtures', n), 'utf8');
function png(w: number, h: number, pad = 0): Uint8Array {
  const b = new Uint8Array(33 + pad); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const dv = new DataView(b.buffer); dv.setUint32(16, w); dv.setUint32(20, h); return b;
}

describe('resolveUrl', () => {
  it('resolves relative, protocol-relative, upgrades http, rejects data:', () => {
    expect(resolveUrl('/a/b.png', 'https://x.com/p/q')).toBe('https://x.com/a/b.png');
    expect(resolveUrl('//cdn.x.com/a.png', 'https://x.com/')).toBe('https://cdn.x.com/a.png');
    expect(resolveUrl('http://x.com/a.png#f', 'https://x.com/')).toBe('https://x.com/a.png');
    expect(resolveUrl('data:image/png;base64,AAA', 'https://x.com/')).toBeNull();
  });
});
describe('extraction', () => {
  it('json-ld Product image ranks first, org logo dropped', () => {
    const c = extractCandidates(fx('jsonld.html'), 'https://www.americanexpress.com/us/credit-cards/card/gold/', ['Gold Card']);
    expect(c.map((x) => x.url)).toEqual(['https://www.americanexpress.com/content/dam/cards/gold-card-art.png']);
    expect(c[0].strategy).toBe('jsonld');
  });
  it('og/twitter', () => {
    const c = extractCandidates(fx('og.html'), 'https://creditcards.chase.com/x', ['Sapphire Preferred']);
    expect(c[0]).toMatchObject({ strategy: 'cdn', url: 'https://creditcards.chase.com/a1_images/sapphire-preferred-card.png?x=1&y=2' });
    expect(c[1].strategy).toBe('twitter');
  });
  it('img/srcset/data-src by name or card-art class; skips banner/logo', () => {
    const c = extractCandidates(fx('img.html'), 'https://creditcards.chase.com/', ['Chase Sapphire Preferred Card']);
    const urls = c.map((x) => x.url);
    expect(urls[0]).toBe('https://creditcards.chase.com/c/large.webp');
    expect(urls).toContain('https://ui.capitalone.com/img/venture-x.png');
    expect(urls.some((u) => /banner|logo/.test(u))).toBe(false);
  });
  it('issuer CDN pattern inside escaped inline JSON', () => {
    const c = extractCandidates(fx('cdn.html'), 'https://www.americanexpress.com/', ['Platinum']);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ strategy: 'cdn', url: 'https://icm.aexp-static.com/Internet/Acquisition/US_en/AppContent/OneSite/category/cardarts/platinum-card.png' });
  });
});
describe('shape / size rejection', () => {
  it('ratio and width', () => {
    expect(shapeOk(856, 540)).toBeNull();
    expect(shapeOk(400, 400)).toBeNull();
    expect(shapeOk(1600, 400)).toMatch(/ratio/);
    expect(shapeOk(300, 600)).toMatch(/ratio/);
    expect(shapeOk(150, 95)).toMatch(/small/);
  });
  it('url heuristics', () => {
    expect(urlLooksBad('https://a.com/img/logo.png')).toBeTruthy();
    expect(urlLooksBad('https://a.com/x/hero-banner.jpg')).toBeTruthy();
    expect(urlLooksBad('https://a.com/cards/gold-card.png')).toBeNull();
  });
  it('reads dimensions from bytes', () => {
    expect(imageSize(png(640, 400))).toEqual({ type: 'png', w: 640, h: 400 });
    expect(imageSize(new TextEncoder().encode('<svg viewBox="0 0 856 540"></svg>'))).toEqual({ type: 'svg', w: 856, h: 540 });
    expect(imageSize(new TextEncoder().encode('<svg width="9"></svg>'))).toBeNull();
  });
});
describe('checkImage / discoverCard', () => {
  const net = (img: Record<string, any>, html = ''): Net => ({
    page: async (u) => ({ ok: true, html, url: u }),
    image: async (u) => img[u] ?? { ok: false, reason: 'HTTP 404' },
  });
  const ok = (w: number, h: number, extra: any = {}) => ({ ok: true, contentType: 'image/png', bytes: png(w, h), ...extra });
  it('rejects non-issuer host, bad type, oversize, wrong ratio', async () => {
    expect((await checkImage(net({}), 'https://www.nerdwallet.com/a.png')).ok).toBe(false);
    expect(await checkImage(net({ 'https://www.chase.com/a.png': { ...ok(800, 500), contentType: 'text/html' } }), 'https://www.chase.com/a.png')).toMatchObject({ ok: false });
    expect(await checkImage(net({ 'https://www.chase.com/a.png': ok(800, 500, { bytes: png(800, 500, 1_600_000) }) }), 'https://www.chase.com/a.png')).toMatchObject({ reason: 'over 1.5 MB' });
    expect(await checkImage(net({ 'https://www.chase.com/a.png': ok(1000, 200) }), 'https://www.chase.com/a.png')).toMatchObject({ ok: false });
    expect(await checkImage(net({ 'https://www.chase.com/a.png': ok(856, 540) }), 'https://www.chase.com/a.png')).toEqual({ ok: true, w: 856, h: 540 });
  });
  it('picks the valid candidate, skipping an invalid higher-ranked one', async () => {
    const html = fx('og.html');
    const n = net({ 'https://creditcards.chase.com/a1_images/sapphire-preferred-card.png?x=1&y=2': ok(856, 540) }, html);
    const r = await discoverCard(n, { id: 'x', names: ['Sapphire Preferred'], pages: ['https://creditcards.chase.com/p'] }, '2026-01-01');
    expect(r.entry).toMatchObject({ w: 856, h: 540, source: 'https://creditcards.chase.com/p', checkedAt: '2026-01-01' });
    expect((await discoverCard(net({}, html), { id: 'x', names: ['x'], pages: ['https://creditcards.chase.com/p'] }, '2026-01-01')).entry).toBeUndefined();
  });
});
describe('commons', () => {
  const page = (license: string, artist = 'Jane') => ({ query: { pages: { 1: { title: 'File:Apple Card.jpg', imageinfo: [{ url: 'https://upload.wikimedia.org/a.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Apple_Card.jpg', mime: 'image/jpeg', width: 1000, height: 630, extmetadata: { LicenseShortName: { value: license }, Artist: { value: `<a>${artist}</a>` } } }] } } } });
  it('requires explicit license + author + name match', () => {
    expect(parseCommons(page('CC BY-SA 4.0'), [['apple']])[0]).toMatchObject({ license: 'CC BY-SA 4.0', author: 'Jane' });
    expect(parseCommons(page('Copyrighted free use'), [['apple']])).toHaveLength(0);
    expect(parseCommons(page('CC0', ''), [['apple']])).toHaveLength(0);
    expect(parseCommons(page('CC0'), [['chase']])).toHaveLength(0);
  });
});
describe('validator / hosts / suggestions', () => {
  const run = (obj: unknown, ids = ['a']) => { const d = mkdtempSync(join(tmpdir(), 'ci-')); writeFileSync(join(d, 'card-images.json'), JSON.stringify(obj)); const e: string[] = []; validateCardImages(d, new Set(ids), e); return e; };
  const good = { url: 'https://www.chase.com/a.png', w: 856, h: 540, source: 'https://www.chase.com/p', checkedAt: '2026-01-01' };
  it('accepts good, flags unknown id / http / aggregator / dims / commons without license', () => {
    expect(run({ a: good })).toEqual([]);
    expect(run({ zz: good })[0]).toMatch(/not a card id/);
    expect(run({ a: { ...good, url: 'http://www.chase.com/a.png' } }).length).toBeGreaterThan(0);
    expect(run({ a: { ...good, url: 'https://www.nerdwallet.com/a.png' } })[0]).toMatch(/not an allowed/);
    expect(run({ a: { ...good, w: 100, h: 60 } })[0]).toMatch(/dimensions/);
    expect(run({ a: { ...good, url: 'https://upload.wikimedia.org/a.png' } })[0]).toMatch(/Commons/);
    expect(run({ a: { ...good, url: 'https://upload.wikimedia.org/a.png', license: 'CC0', author: 'x' } })).toEqual([]);
  });
  it('hosts + schema + proposals', () => {
    expect(isIssuerHost('icm.aexp-static.com')).toBe(true); expect(isIssuerHost('evilchase.com')).toBe(false);
    expect(cardImageSchema.safeParse(good).success).toBe(true);
    const p = buildProposals({ a: good }, {});
    expect(p[0]).toMatchObject({ kind: 'card', itemId: 'a', path: ['image'], proposedValue: good });
    expect(buildProposals({ a: good }, { a: good })).toHaveLength(0);
  });
});
