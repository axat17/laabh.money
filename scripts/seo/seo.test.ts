import { describe, expect, it } from 'vitest';
import { posix } from 'node:path';
import type { Card, Merchant } from '../../src/lib/schema';
import { per100 } from '../../src/lib/plain';
import { esc, html, jsonLd, raw, relRoot, slugify, uniqueSlugs, visibleText } from './html';
import { buildSite, defaultCtx, MAX_PAGES, rankCategory, say, selectStores, type SeoData, type SeoOptions } from './pages';
import { loadData, siteUrlFromEnv } from './generate';

const data = loadData();
const opts: SeoOptions = { siteUrl: 'https://perkpilot.app', today: '2026-12-09', storeLimit: 800 };
const site = buildSite(data, opts);

// Same list as e2e/qa-check.cjs (docs/UX-SPEC.md banned words), checked on visible text.
const BANNED = /\b(benefits?|credits?(?! cards?)|perks?|multipliers?|\d+(\.\d+)?x|earn rate|cpp|cents per point|valuation|currency|currencies|membership rewards|ultimate rewards|period|monthly|quarterly|semi-?annual|anniversary|open date|annual fee|net value|wallet|merchants?|export|import|share link|rotating|sign-up bonus|transfer partners?|missed)\b|\.ics/ig;
// Proper names (card, bank and store names) are allowed to contain those words ("Alliant Credit Union").
const names = [...data.cards.flatMap(c => [c.name, c.issuer]), ...data.merchants.flatMap(m => [m.name, ...m.aliases])]
  .filter(n => new RegExp(BANNED.source, 'i').test(n)).sort((a, b) => b.length - a.length);

describe('escaping', () => {
  it('escapes every HTML-special character', () => {
    expect(esc(`<script>"a" & 'b' \`c\`</script>`)).toBe('&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39; &#96;c&#96;&lt;/script&gt;');
    expect(esc(null)).toBe('');
    expect(esc(5)).toBe('5');
  });
  it('the html tag escapes values but not raw() or nested html', () => {
    const v = '"><img src=x onerror=alert(1)>';
    expect(html`<a title="${v}">${v}</a>`.html).toBe('<a title="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;">&quot;&gt;&lt;img src=x onerror=alert(1)&gt;</a>');
    expect(html`<p>${raw('<b>ok</b>')}${html`<i>${'<x>'}</i>`}${['a', '<'] }</p>`.html).toBe('<p><b>ok</b><i>&lt;x&gt;</i>a&lt;</p>');
  });
  it('JSON-LD cannot close its script tag', () => {
    const s = jsonLd({ name: '</script><script>alert(1)</script>&' });
    expect(s).not.toMatch(/<|>|&/);
    expect(JSON.parse(s).name).toBe('</script><script>alert(1)</script>&');
  });
  it('hostile data text never reaches the page unescaped', () => {
    const evil = '<script>alert(1)</script>"><img src=x onerror=alert(2)>';
    const card: Card = { ...data.cards[0], id: 'evil-card', name: `Evil ${evil}`, issuer: evil,
      benefits: [{ ...data.cards[0].benefits[0], name: evil, description: evil, howToUse: evil }],
      sources: [{ url: 'javascript:alert(3)', title: evil }] };
    const store: Merchant = { name: `Evil Store ${evil}`, aliases: [evil], category: 'groceries', note: evil, overrides: [] };
    const d: SeoData = { ...data, cards: [...data.cards, card], merchants: [store], curatedNames: [store.name] };
    const out = buildSite(d, opts).pages.filter(p => /evil/.test(p.path) || p.path === 'cards/index.html');
    expect(out.length).toBe(3);
    for (const p of out) {
      expect(p.html).not.toMatch(/<script>alert|<img src=x|javascript:/);
      expect(p.html.match(/<script/g)!.length).toBe(p.html.match(/<script type="application\/ld\+json">/g)!.length);
    }
  });
});

describe('slugs', () => {
  it('slugify is URL-safe and readable', () => {
    expect(slugify("Trader Joe's")).toBe('trader-joes');
    expect(slugify('Café & Bar')).toBe('cafe-and-bar');
    expect(slugify('  7-Eleven!! ')).toBe('7-eleven');
    expect(slugify('% Arabica')).toBe('arabica');
    expect(slugify('日本')).toBe('');
    expect(slugify('x'.repeat(200)).length).toBeLessThanOrEqual(80);
  });
  it('collisions get a stable hash suffix; other names keep their slug', () => {
    const a = uniqueSlugs(['Fry’s', "Fry's", 'Kroger', '日本']);
    expect(a.get('Kroger')).toBe('kroger');
    expect(a.get('Fry’s')).not.toBe(a.get("Fry's"));
    expect(a.get('Fry’s')).toMatch(/^frys-[a-z0-9]{6}$/);
    expect(a.get('日本')).toMatch(/^store-[a-z0-9]{6}$/);
    const b = uniqueSlugs(['Zzz', "Fry's", 'Kroger', 'Fry’s']);
    expect(b.get("Fry's")).toBe(a.get("Fry's"));
    expect(b.get('Kroger')).toBe('kroger');
  });
  it('every generated store slug is unique, URL-safe and stable across runs', () => {
    const slugs = [...site.storeSlugs.values()];
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(buildSite(data, opts).storeSlugs).toEqual(site.storeSlugs);
    expect(site.storeSlugs.get('Costco')).toBe('costco');
  });
  it('relRoot walks back to the site root', () => {
    expect(relRoot('cards/amex-gold/')).toBe('../../');
    expect(relRoot('cards/')).toBe('../');
    expect(relRoot('')).toBe('./');
  });
});

describe('ranking', () => {
  const ctx = defaultCtx(data.currencies);
  const base = data.cards.find(c => c.rewardType === 'cashback' && c.currencyId === 'cash')!;
  const portalCard: Card = { ...base, id: 'portal-test', name: 'Portal Test', baseEarn: 1,
    earn: [{ category: 'hotels', multiplier: 10, note: 'Booked via Chase Travel', rotating: false }], rotatingSchedule: [] };
  const normalCard: Card = { ...base, id: 'normal-test', name: 'Normal Test', baseEarn: 1,
    earn: [{ category: 'hotels', multiplier: 3, rotating: false }], rotatingSchedule: [] };
  it('uses normal (non-portal) rates: a portal-only 10x does not beat a normal 3x', () => {
    const rows = rankCategory([portalCard, normalCard], 'hotels', opts.today, ctx);
    expect(rows.map(r => r.card.id)).toEqual(['normal-test', 'portal-test']);
    expect(per100(rows[1])).toBe(1);
    expect(rows[1].portal?.where).toBe('Chase Travel');
  });
  it('category pages show the normal rate and the portal rate only as an "if you book through" note', () => {
    const d = { ...data, cards: [portalCard, normalCard] };
    const p = buildSite(d, { ...opts, storeLimit: 0 }).pages.find(x => x.path === 'best-card-for/hotels/index.html')!;
    const t = visibleText(p.html);
    expect(t.indexOf('Normal Test')).toBeLessThan(t.indexOf('Portal Test'));
    expect(t).toMatch(/Portal Test Or \$10 back per \$100 if you book through Chase Travel\. about \$1 /);
  });
  it('real category pages list 15 cards in descending $ per $100', () => {
    for (const p of site.pages.filter(x => /^best-card-for\/[^/]+\/index/.test(x.path))) {
      const vals = [...p.html.matchAll(/<td class="num">about \$([\d.,]+)<\/td>/g)].map(m => Number(m[1]));
      expect(vals.length).toBe(15);
      expect([...vals].sort((a, b) => b - a)).toEqual(vals);
    }
  });
});

describe('generated pages', () => {
  it('stay within page-count limits', () => {
    expect(site.pages.length).toBeLessThan(MAX_PAGES);
    expect(site.pages.filter(p => p.path.startsWith('cards/')).length).toBe(data.cards.length + 1);
    expect(site.pages.filter(p => p.path.startsWith('best-card-for/')).length).toBe(data.categories.length + 1);
    const stores = site.pages.filter(p => /^stores\/[^/]+\//.test(p.path)).length;
    expect(stores).toBe(opts.storeLimit);
    const most = buildSite(data, { ...opts, storeLimit: 100000 });
    expect(most.pages.length).toBeLessThan(MAX_PAGES);
  });
  it('always keep curated stores, even with a tiny limit', () => {
    const curated = data.merchants.filter(m => data.curatedNames.includes(m.name)).length;
    expect(selectStores(data, 10).length).toBe(curated);
    expect(selectStores(data, 300).length).toBe(300);
  });
  it('contain no banned words in visible text', () => {
    const bad: string[] = [];
    for (const p of site.pages) {
      let t = visibleText(p.html);
      for (const n of names) t = t.split(n).join(' ');
      t = t.replace(/\bcredit unions?\b/gi, ' '); // a kind of bank, not jargon
      const hits = t.match(BANNED);
      if (hits) bad.push(`${p.path}: ${[...new Set(hits)].join(', ')}`);
    }
    expect(bad).toEqual([]);
  });
  it('guides: this season’s and next season’s bonus stores, and worked examples from the app’s own math', () => {
    const g = (slug: string) => visibleText(site.pages.find(p => p.path === `guides/${slug}/index.html`)!.html);
    expect(g('bonus-stores')).toContain('Right now: Oct 1, 2026'); expect(g('bonus-stores')).toContain('Next: Jan 1, 2027');
    expect(g('credit-card-payoff')).toContain('If you owe $5,000'); expect(g('balance-transfer')).toContain('Cost if you move'); expect(g('chase-5-24')).toContain('March 11, 2027');
  });
  it('a hotel card page leads with its own hotels', () => {
    const t = visibleText(site.pages.find(p => p.path === 'cards/amex-hilton-aspire/index.html')!.html);
    expect(t).toContain('It gives the most back at Hilton hotels: about $7 for every $100.');
  });
  it('say() rewrites data jargon', () => {
    expect(say('3x on dining; quarterly bonus; statement credit; monthly perks', { rewardType: 'points' }))
      .toBe('3 points per $1 on dining; every-3-months bonus; money back on your bill; every-month extras');
    expect(say('5x hotels', { rewardType: 'cashback' })).toBe('5% back hotels');
  });
  it('are self-contained: canonical, one h1, no external assets, relative links that resolve', () => {
    const paths = new Set(site.pages.map(p => p.path));
    for (const p of site.pages) {
      const dir = p.path.replace(/index\.html$/, '');
      expect(p.html).toContain(`<link rel="canonical" href="https://perkpilot.app/${dir}">`);
      expect(p.html.match(/<h1>/g)?.length).toBe(1);
      expect(p.html).not.toMatch(/<script\s+src|<link rel="stylesheet"|<img|<iframe|@import|url\(/i);
      for (const [, href] of p.html.matchAll(/<a [^>]*href="([^"]+)"/g)) {
        if (/^https?:/.test(href)) continue;
        expect(href.startsWith('/')).toBe(false);
        const target = posix.normalize(posix.join(dir, href.split('#')[0] || './'));
        if (target === '.' || target === './') continue; // the app itself (index.html)
        expect(paths.has(`${target.replace(/\/?$/, '/')}index.html`), `${p.path} -> ${href}`).toBe(true);
      }
    }
  });
  it('card pages link to the app deep route and have the requested title', () => {
    const p = site.pages.find(x => x.path === 'cards/amex-gold/index.html')!;
    expect(p.html).toContain('href="../../#/card/amex-gold"');
    expect(p.html).toMatch(/<title>[^<]+: free money, rewards &amp; which purchases it&#39;s best for \| PerkPilot<\/title>/);
    const s = site.pages.find(x => x.path === 'stores/costco/index.html')!;
    expect(s.html).toContain('href="../../#/which-card/store/Costco"');
  });
});

describe('sitemap and robots', () => {
  it('is valid XML listing every page once with absolute URLs', () => {
    const doc = new DOMParser().parseFromString(site.sitemapXml, 'application/xml');
    expect(doc.getElementsByTagName('parsererror').length).toBe(0);
    expect(doc.documentElement.namespaceURI).toBe('http://www.sitemaps.org/schemas/sitemap/0.9');
    const locs = [...doc.getElementsByTagName('loc')].map(e => e.textContent!);
    expect(locs.length).toBe(site.pages.length + 1);
    expect(new Set(locs).size).toBe(locs.length);
    for (const l of locs) expect(l).toMatch(/^https:\/\/perkpilot\.app\/([a-z0-9-]+\/)*$/);
    for (const e of doc.getElementsByTagName('lastmod')) expect(e.textContent).toBe(data.meta.generatedAt.slice(0, 10));
    expect(locs.length).toBeLessThan(50000);
    expect(site.sitemapXml.length).toBeLessThan(50 * 1024 * 1024);
  });
  it('robots allows all and points at the sitemap; SITE_URL is validated', () => {
    expect(site.robotsTxt).toBe('User-agent: *\nAllow: /\n\nSitemap: https://perkpilot.app/sitemap.xml\n');
    expect(siteUrlFromEnv(undefined)).toBe('https://perkpilot.app');
    expect(siteUrlFromEnv('https://axat17.github.io/laabh.money/')).toBe('https://axat17.github.io/laabh.money');
    expect(() => siteUrlFromEnv('perkpilot.app')).toThrow();
    const gh = buildSite(data, { ...opts, siteUrl: 'https://axat17.github.io/laabh.money', storeLimit: 0 });
    expect(gh.sitemapXml).toContain('<loc>https://axat17.github.io/laabh.money/cards/amex-gold/</loc>');
  });
});
