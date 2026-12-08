// @vitest-environment node
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Card } from '../../src/lib/schema';
import { htmlToText } from '../lib/html';
import { isAllowed, parseRobots } from '../lib/robots';
import { createFetcher } from '../lib/fetcher';
import { buildNameIndex, cardNames, getField, runExtractor, type ExtractorSpec } from './extract';
import { AUTO_APPLY_FIELDS, applyPolicy, staleCards } from './policy';
import { matchNews, parseFeed } from './rss';
import { comparePage, mergeSnapshot, snapshotPage } from './snapshot';
import { keywordWindows, normalizeText, wordDiff } from './text';
import { checkConfig, parseArgs, run, type WatchConfig } from './run';
import { formatReport, type WatchFindings } from './report';

const fx = (f: string) => readFileSync(join(__dirname, 'fixtures', f), 'utf8');
const KW = ['annual fee', 'credit', 'points', 'bonus', 'miles'];
const card = (o: Partial<Card> = {}): Card => ({
  id: 'x', name: 'X Card', issuer: 'I', network: 'visa', annualFeeUsd: 95, currency: 'Pts', currencyId: 'p', rewardType: 'points',
  status: 'open', tags: [], foreignTxFeePct: 0, rotatingSchedule: [], applicationRules: [], firstYearAnnualFeeWaived: false,
  pointValueCents: 1, baseEarn: 1, earn: [], sources: [{ url: 'https://i.com/x' }], lastVerified: '2026-01-01', confidence: 'verified',
  signupBonus: { amount: 60000, unit: 'points', spendUsd: 4000, months: 3 },
  benefits: [{ id: 'hotel', name: 'Hotel', valueUsd: 100, period: 'annual', resetBasis: 'calendar', description: 'd', enrollmentRequired: false }],
  ...o,
} as Card);

describe('html + keyword windows', () => {
  it('decodes registered marks and keeps block structure', () => {
    expect(htmlToText('<p>Rewards&reg; points</p><script>x()</script><li>a</li>')).toBe('Rewards® points\na');
  });
  it('cuts windows around keywords with one segment of context and merges neighbours', () => {
    const t = 'Intro\nNav\nUnrelated A\nContext before\nThe annual fee is $95\nContext after\nUnrelated B\nUnrelated C\nUnrelated D\nEarn 5 points per $1';
    const w = keywordWindows(t, KW);
    expect(w).toEqual(['Context before The annual fee is $95 Context after', 'Unrelated D Earn 5 points per $1']);
  });
  it('splits very long lines into sentences', () => {
    const long = 'Filler sentence here. '.repeat(20) + 'This card has a $0 annual fee. ' + 'More filler text. '.repeat(20);
    const w = keywordWindows(long, KW);
    expect(w).toHaveLength(1);
    expect(w[0]).toContain('$0 annual fee');
    expect(w[0].length).toBeLessThan(120);
  });
});

describe('normalization stability', () => {
  const page = fx('amex-platinum.html');
  const other = page
    .replace('December 6, 2026 at 10:32 AM ET', 'March 14, 2027 at 4:05 PM ET')
    .replace('2026-12-06T10:32:11Z', '2027-03-14T16:05:59Z')
    .replace('a8F3kd92Lq0Zx77Pq1Ww9e', 'Zq81Lw0x77AbCdEfGh2934')
    .replace('&copy; 2026', '&copy; 2027')
    .replace('utm_campaign=99', 'utm_campaign=123');
  it('same page with different timestamps/tokens -> same hash', () => {
    expect(other).not.toBe(page);
    const a = snapshotPage(htmlToText(page), KW, '2026-12-06'), b = snapshotPage(htmlToText(other), KW, '2027-03-14');
    expect(a.pageHash).toBe(b.pageHash);
    expect(normalizeText(htmlToText(page))).toBe(normalizeText(htmlToText(other)));
  });
  it('keeps money amounts and a real change changes the hash', () => {
    const t = normalizeText('Fee $895 on 12/06/2026, updated 5 minutes ago. 80,000 points');
    expect(t).toContain('$895'); expect(t).toContain('80,000');
    const a = snapshotPage(htmlToText(page), KW, 'd'), b = snapshotPage(htmlToText(page.replace('$895', '$995')), KW, 'd');
    expect(a.pageHash).not.toBe(b.pageHash);
  });
});

describe('snapshots and diff', () => {
  it('reports new pages as baseline, unchanged as null, and diffs changed windows', () => {
    const a = snapshotPage('The annual fee is $95.\nNothing\nNothing\nNothing\nEarn 2 points', KW, '2026-01-01');
    const b = snapshotPage('The annual fee is $125.\nNothing\nNothing\nNothing\nEarn 2 points', KW, '2026-02-01');
    expect(comparePage('u', undefined, a)?.kind).toBe('new');
    expect(comparePage('u', a, snapshotPage('The annual fee is $95.\nNothing\nNothing\nNothing\nEarn 2 points', KW, 'later'))).toBeNull();
    const c = comparePage('u', a, b)!;
    expect(c.kind).toBe('changed');
    expect(c.diffs).toHaveLength(1);
    expect(c.diffs[0]).toContain('[-$95.-] {+$125.+}');
  });
  it('word diff elides long unchanged runs and truncates', () => {
    const same = Array.from({ length: 30 }, (_, i) => `w${i}`).join(' ');
    const d = wordDiff(`${same} old`, `${same} new`);
    expect(d).toContain('…');
    expect(d).toContain('[-old-] {+new+}');
    expect(wordDiff('a '.repeat(500), 'b '.repeat(500), 100).length).toBeLessThanOrEqual(100);
  });
  it('merge keeps old snapshot (and its date) when unchanged or not fetched', () => {
    const p = snapshotPage('annual fee $95', KW, '2026-01-01');
    const same = snapshotPage('annual fee $95', KW, '2026-06-01');
    const m = mergeSnapshot('x', { cardId: 'x', pages: { u1: p, u2: p } }, { u1: same }, ['u1', 'u2']);
    expect(m.pages.u1.changedOn).toBe('2026-01-01');
    expect(m.pages.u2).toBe(p);
  });
});

describe('extractors fail closed', () => {
  const spec = { pattern: '\\$(\\d{1,3}) annual fee' };
  it('finds a single value, even when repeated', () => {
    const r = runExtractor('annualFeeUsd', spec, [{ url: 'a', text: '$95 annual fee. Again: $95 Annual Fee' }]);
    expect(r).toMatchObject({ status: 'found', value: 95, urls: ['a'] });
  });
  it('0 matches -> unknown', () => {
    expect(runExtractor('annualFeeUsd', spec, [{ url: 'a', text: 'no fee info' }])).toMatchObject({ status: 'unknown', reason: 'no match' });
  });
  it('>1 distinct values (also across pages) -> unknown', () => {
    expect(runExtractor('annualFeeUsd', spec, [{ url: 'a', text: '$0 annual fee' }, { url: 'b', text: '$95 annual fee' }]))
      .toMatchObject({ status: 'unknown', values: [0, 95] });
  });
  it('out of bounds, bad capture, bad group count -> unknown', () => {
    expect(runExtractor('annualFeeUsd', { ...spec, max: 0 }, [{ url: 'a', text: '$0 annual fee; $95 annual fee' }]).status).toBe('unknown');
    expect(runExtractor('annualFeeUsd', { pattern: '(\\w+) annual fee' }, [{ url: 'a', text: 'big annual fee' }]).status).toBe('unknown');
    expect(runExtractor('annualFeeUsd', { pattern: '\\$\\d+ annual fee' }, [{ url: 'a', text: '$9 annual fee' }])).toMatchObject({ status: 'unknown' });
    expect(runExtractor('annualFeeUsd', { pattern: '(' }, [{ url: 'a', text: '' }]).status).toBe('unknown');
  });
  it('parses thousands separators, valueMap and url restriction', () => {
    expect(runExtractor('signupBonus.amount', { pattern: 'earn (\\d{2,3},\\d{3}) points' }, [{ url: 'a', text: 'Earn 80,000 points' }])).toMatchObject({ value: 80000 });
    expect(runExtractor('annualFeeUsd', { pattern: '\\b(no) annual fee', valueMap: { no: 0 } }, [{ url: 'a', text: 'No annual fee' }])).toMatchObject({ value: 0 });
    expect(runExtractor('annualFeeUsd', { ...spec, urls: ['b'] }, [{ url: 'a', text: '$95 annual fee' }])).toMatchObject({ status: 'unknown', reason: 'no fetched page to check' });
  });
  it('ignores the ® mark between words', () => {
    expect(runExtractor('signupBonus.amount', { pattern: 'earn (\\d{2,3},\\d{3}) membership rewards points' }, [{ url: 'a', text: 'Earn 80,000 Membership Rewards® points' }]).status).toBe('found');
  });
});

describe('report', () => {
  it('lists each new-baseline card once, even with several pages', () => {
    const snap = snapshotPage('annual fee $95', KW, 'd');
    const ch = (u: string) => comparePage(u, undefined, snap)!;
    const f: WatchFindings = { today: 'd', mode: 'online', write: false, cardsChecked: 2, pagesFetched: 3, pagesTotal: 3,
      pageChanges: [{ cardId: 'a', change: ch('1') }, { cardId: 'a', change: ch('2') }, { cardId: 'b', change: ch('3') }],
      extractions: new Map(), changes: [], verifiedBumped: [], failures: [], stale: [], news: [], feedFailures: [], errors: [], notes: [] };
    expect(formatReport(f)).toContain('New baseline snapshots (first time seen, nothing to compare): a, b\n');
  });
});

describe('extractor attribution (sibling-card comparison blocks)', () => {
  const cfg: WatchConfig = JSON.parse(fx('../sources.json'));
  const cards: Card[] = JSON.parse(readFileSync(join(__dirname, '../../public/data/cards.json'), 'utf8'));
  const names = buildNameIndex(cards.map((c) => ({ id: c.id, names: cardNames(c.name, cfg.cards[c.id]?.aliases) })));
  const page = (file: string, url = 'u') => [{ url, text: htmlToText(fx(file)) }];
  const ex = (id: string, field: string, file: string) => runExtractor(field, cfg.cards[id].extractors![field] as ExtractorSpec, page(file), { cardId: id, names });

  it('fixtures really contain the sibling numbers (without attribution they leak or go ambiguous)', () => {
    const spec = cfg.cards['chase-sapphire-preferred'].extractors!['signupBonus.amount'];
    expect(runExtractor('signupBonus.amount', spec, page('chase-sapphire-preferred.html'))).toMatchObject({ status: 'unknown', values: [75000, 100000] });
    const fee = cfg.cards['chase-freedom-unlimited'].extractors!.annualFeeUsd;
    expect(runExtractor('annualFeeUsd', fee, page('chase-freedom-unlimited.html'))).toMatchObject({ status: 'unknown', reason: expect.stringContaining('795') });
  });
  it('Sapphire Preferred page: ignores the Reserve block (100,000 / $6,000 / $795)', () => {
    expect(ex('chase-sapphire-preferred', 'signupBonus.amount', 'chase-sapphire-preferred.html')).toMatchObject({ status: 'found', value: 75000 });
    expect(ex('chase-sapphire-preferred', 'signupBonus.spendUsd', 'chase-sapphire-preferred.html')).toMatchObject({ status: 'found', value: 5000 });
    expect(ex('chase-sapphire-preferred', 'annualFeeUsd', 'chase-sapphire-preferred.html')).toMatchObject({ status: 'found', value: 95 });
  });
  it('Sapphire Reserve page: ignores the Preferred block (75,000)', () => {
    const r = ex('chase-sapphire-reserve', 'signupBonus.amount', 'chase-sapphire-reserve.html');
    expect(r).toMatchObject({ status: 'found', value: 125000 });
    expect(r.status === 'found' && r.snippet).not.toContain('75,000');
    expect(ex('chase-sapphire-reserve', 'annualFeeUsd', 'chase-sapphire-reserve.html')).toMatchObject({ status: 'found', value: 795 });
  });
  it('Freedom Unlimited page: the Reserve $795 fee is not attributed to it', () => {
    expect(ex('chase-freedom-unlimited', 'annualFeeUsd', 'chase-freedom-unlimited.html')).toMatchObject({ status: 'found', value: 0 });
  });
  it('Amex Uber Cash: Gold $10 vs Platinum $15 each resolve to the page\'s own card', () => {
    expect(ex('amex-gold', 'benefits.uber-cash', 'amex-gold.html')).toMatchObject({ status: 'found', value: 10 });
    expect(ex('amex-platinum', 'benefits.uber-cash', 'amex-platinum.html')).toMatchObject({ status: 'found', value: 15 });
    expect(ex('amex-gold', 'annualFeeUsd', 'amex-gold.html')).toMatchObject({ status: 'found', value: 325 });
    expect(ex('amex-platinum', 'annualFeeUsd', 'amex-platinum.html')).toMatchObject({ status: 'found', value: 895 });
  });
  it('a page that only shows another card\'s number is unknown, not a guess', () => {
    const r = runExtractor('annualFeeUsd', { pattern: '\\$(\\d{2,3}) annual fee' }, [{ url: 'u', text: 'Chase Sapphire Reserve Credit Card. $795 annual fee' }], { cardId: 'chase-sapphire-preferred', names });
    expect(r).toMatchObject({ status: 'unknown', reason: expect.stringContaining('another card') });
  });
  it('longest name wins and own-name matches are preferred over unattributed ones', () => {
    const idx = buildNameIndex([{ id: 'v', names: ['Venture'] }, { id: 'vx', names: ['Venture X'] }]);
    const spec = { pattern: '\\$(\\d{2,3}) annual fee' };
    expect(runExtractor('annualFeeUsd', spec, [{ url: 'u', text: 'Venture X: $395 annual fee' }], { cardId: 'v', names: idx }).status).toBe('unknown');
    expect(runExtractor('annualFeeUsd', spec, [{ url: 'u', text: 'Venture X: $395 annual fee' }], { cardId: 'vx', names: idx })).toMatchObject({ value: 395 });
    const t = 'Intro: $95 annual fee. ' + 'filler '.repeat(40) + 'Venture X: $395 annual fee';
    expect(runExtractor('annualFeeUsd', spec, [{ url: 'u', text: t }], { cardId: 'vx', names: idx })).toMatchObject({ status: 'found', value: 395 });
    expect(runExtractor('annualFeeUsd', spec, [{ url: 'u', text: 'a $95 annual fee or a $10 annual fee' }], { cardId: 'vx', names: idx }).status).toBe('unknown');
  });
});

describe('auto-update policy', () => {
  const found = (field: string, value: number) => ({ field, status: 'found' as const, value, urls: ['https://i.com/x'], snippet: 's' });
  const unknown = (field: string) => ({ field, status: 'unknown' as const, reason: 'no match', values: [], urls: [] });
  it('auto-applies only the annual fee', () => {
    expect([...AUTO_APPLY_FIELDS]).toEqual(['annualFeeUsd']);
  });
  it('signup bonus and benefit values are proposed (report-only), never written, and block the lastVerified bump', () => {
    const input = [card()];
    const r = applyPolicy(input, new Map([['x', [found('signupBonus.amount', 100000), found('signupBonus.spendUsd', 6000), found('benefits.hotel', 50)]]]), '2026-12-06');
    expect(r.cards[0]).toEqual(input[0]);
    expect(r.changes).toHaveLength(3);
    for (const c of r.changes) expect(c).toMatchObject({ applied: false, proposed: true });
    expect(r.verifiedBumped).toEqual([]);
  });
  it('writes only unambiguous differing values and bumps lastVerified when all extractors matched', () => {
    const r = applyPolicy([card()], new Map([['x', [found('annualFeeUsd', 125), found('benefits.hotel', 100)]]]), '2026-12-06');
    expect(r.cards[0].annualFeeUsd).toBe(125);
    expect(r.changes).toEqual([expect.objectContaining({ field: 'annualFeeUsd', current: 95, found: 125, applied: true })]);
    expect(r.cards[0].lastVerified).toBe('2026-12-06');
    expect(r.cards[0].confidence).toBe('verified');
  });
  it('does not bump lastVerified if any extractor is unknown, but still applies the clear annual fee', () => {
    const r = applyPolicy([card()], new Map([['x', [found('annualFeeUsd', 125), unknown('signupBonus.amount')]]]), '2026-12-06');
    expect(r.cards[0].annualFeeUsd).toBe(125);
    expect(r.cards[0].lastVerified).toBe('2026-01-01');
  });
  it('never touches unknown fields, never creates or deletes benefits, never edits the input', () => {
    const input = [card()];
    const r = applyPolicy(input, new Map([['x', [unknown('annualFeeUsd'), found('benefits.new-thing', 50)]]]), '2026-12-06');
    expect(r.cards[0]).toEqual(input[0]);
    expect(r.cards[0].benefits.map((b) => b.id)).toEqual(['hotel']);
    expect(r.changes[0]).toMatchObject({ applied: false, field: 'benefits.new-thing' });
    expect(getField(r.cards[0], 'benefits.new-thing')).toBeUndefined();
  });
  it('matching values: no change; lastVerified refreshed only when old, and only for verified cards', () => {
    const res = new Map([['x', [found('annualFeeUsd', 95)]]]);
    expect(applyPolicy([card({ lastVerified: '2026-12-01' })], res, '2026-12-06').cards[0].lastVerified).toBe('2026-12-01');
    expect(applyPolicy([card()], res, '2026-12-06').verifiedBumped).toEqual(['x']);
    expect(applyPolicy([card({ confidence: 'from-training-needs-check' })], res, '2026-12-06').verifiedBumped).toEqual([]);
  });
  it('stale cards', () => {
    expect(staleCards([card(), card({ id: 'f', lastVerified: '2026-12-01' })], new Date('2026-12-06')).map((s) => s.id)).toEqual(['x']);
  });
});

describe('RSS / Atom parsing and matching', () => {
  const items = parseFeed(fx('doctorofcredit-feed.xml'), 'DoC');
  it('parses RSS items with CDATA and entities', () => {
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ title: '[Expired] Chase Sapphire Preferred: 100,000 Point Offer', link: 'https://www.example.com/csp-100k/' });
    expect(items[1].title).toBe('Capital One Venture X & Venture: New Lounge Rules');
    expect(new Set(items.map((i) => i.id)).size).toBe(3);
  });
  it('parses Atom entries (link href)', () => {
    expect(parseFeed(fx('atom-feed.xml'), 'A')[0]).toMatchObject({ title: 'Amex Platinum adds a new credit', link: 'https://www.example.com/amex-plat-credit' });
  });
  it('survives garbage', () => {
    expect(parseFeed('<rss><item><title>unterminated', 'x')).toEqual([]);
    expect(parseFeed('not xml at all', 'x')).toEqual([]);
  });
  it('matches titles to cards; longer alias wins over a contained one', () => {
    const aliases = { csp: ['Sapphire Preferred'], vx: ['Venture X'], v: ['Capital One Venture', 'Venture'], dc: ['Double Cash'] };
    const m = matchNews(items, aliases);
    expect(m.map((x) => x.cardIds)).toEqual([['csp'], ['v', 'vx']]);
    expect(matchNews([{ ...items[0], title: 'Capital One Venture X review' }], aliases)[0].cardIds).toEqual(['vx']);
    expect(matchNews([{ ...items[0], title: 'Adventure time' }], aliases)).toEqual([]);
  });
});

describe('robots + polite fetcher', () => {
  const txt = 'User-agent: *\nDisallow: /private\nAllow: /private/ok\nCrawl-delay: 3\n\nUser-agent: LaabhBot\nDisallow: /nobot$\n';
  it('prefers the specific agent group', () => {
    const r = parseRobots(txt, 'LaabhBot/1.0 (+https://laabh.money)');
    expect(isAllowed(r, '/nobot')).toBe(false);
    expect(isAllowed(r, '/private')).toBe(true);
  });
  it('falls back to * with longest-match allow and crawl-delay', () => {
    const r = parseRobots(txt, 'Other');
    expect(isAllowed(r, '/private/x')).toBe(false);
    expect(isAllowed(r, '/private/ok')).toBe(true);
    expect(r.crawlDelaySec).toBe(3);
  });
  const opts = { userAgent: 'LaabhBot/1.0 (+https://laabh.money)', respectRobotsTxt: true, minDelayMsPerHost: 0, timeoutMs: 1000, retries: 1, maxBytesPerPage: 1e6, sleep: async () => {} };
  it('obeys robots, retries 5xx, reports blocks, sends honest UA', async () => {
    let n = 0;
    const fetchImpl = vi.fn(async (u: any) => {
      const url = String(u);
      if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nDisallow: /secret');
      if (url.endsWith('/flaky')) return ++n === 1 ? new Response('', { status: 503 }) : new Response('<p>hi</p>', { headers: { 'content-type': 'text/html' } });
      if (url.endsWith('/forbidden')) return new Response('', { status: 403 });
      return new Response('<rss><item><title>t</title></item></rss>', { headers: { 'content-type': 'application/rss+xml' } });
    }) as unknown as typeof fetch;
    const f = createFetcher({ ...opts, fetchImpl });
    expect(await f('https://a.com/secret')).toMatchObject({ ok: false, reason: 'disallowed by robots.txt', blocked: true });
    expect(await f('https://a.com/flaky')).toMatchObject({ ok: true, text: 'hi' });
    expect(await f('https://a.com/forbidden')).toMatchObject({ ok: false, reason: 'HTTP 403', blocked: true });
    expect(await f('https://a.com/feed')).toMatchObject({ ok: true, raw: '<rss><item><title>t</title></item></rss>' });
    const headers = (fetchImpl as any).mock.calls[1][1].headers;
    expect(headers['user-agent']).toBe('LaabhBot/1.0 (+https://laabh.money)');
  });
  it('robots.txt 403 means whole site disallowed', async () => {
    const f = createFetcher({ ...opts, fetchImpl: (async () => new Response('', { status: 403 })) as unknown as typeof fetch });
    expect(await f('https://b.com/page')).toMatchObject({ ok: false, blocked: true, reason: 'disallowed by robots.txt' });
  });
  it('waits between requests to the same host', async () => {
    const waits: number[] = [];
    const f = createFetcher({ ...opts, minDelayMsPerHost: 3000, respectRobotsTxt: false, sleep: async (ms) => { waits.push(ms); },
      fetchImpl: (async () => new Response('x')) as unknown as typeof fetch });
    await f('https://c.com/1'); await f('https://c.com/2');
    expect(waits.length).toBe(1);
    expect(waits[0]).toBeGreaterThan(2000);
  });
});

describe('config + end-to-end offline run', () => {
  it('sources.json is consistent with cards.json and seeds extractors for all verified cards', () => {
    const cfg: WatchConfig = JSON.parse(fx('../sources.json'));
    const cards: Card[] = JSON.parse(readFileSync(join(__dirname, '../../public/data/cards.json'), 'utf8'));
    expect(checkConfig(cfg, cards)).toEqual([]);
    const verified = cards.filter((c) => c.confidence === 'verified').map((c) => c.id);
    for (const id of verified) expect(Object.keys(cfg.cards[id]?.extractors ?? {}).length, id).toBeGreaterThan(0);
    for (const w of Object.values(cfg.cards)) for (const s of Object.values(w.extractors ?? {})) expect(new RegExp(`${s.pattern}|`).exec('')!.length, s.pattern).toBe(2);
  });
  it('args', () => {
    expect(parseArgs([]).write).toBe(false);
    expect(parseArgs(['--card', 'a', '--card', 'b', '--write', '--offline']).cards).toEqual(['a', 'b']);
    expect(() => parseArgs(['--bogus'])).toThrow();
  });
  it('runs on fixtures, writes only into the staging copy, applies the one clear change', async () => {
    const out = mkdtempSync(join(tmpdir(), 'watch-'));
    const realCards = readFileSync(join(__dirname, '../../public/data/cards.json'), 'utf8');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const code = await run(['--offline', '--write', '--out', out, '--today', '2026-12-06'], {});
    log.mockRestore();
    expect(code).toBe(0);
    expect(readFileSync(join(__dirname, '../../public/data/cards.json'), 'utf8')).toBe(realCards);
    const report = readFileSync(join(out, 'watch-report.md'), 'utf8');
    expect(report).toContain('capital-one-venture-x');
    expect(report).toContain('[-$10-] {+$15+}');
    expect(report).toContain('disallowed by robots.txt');
    expect(report).toContain('Chase Sapphire Preferred: 100,000 Point Offer');
    const staged: Card[] = JSON.parse(readFileSync(join(out, 'offline/data/cards.json'), 'utf8'));
    const vx = staged.find((c) => c.id === 'capital-one-venture-x')!;
    expect(vx.annualFeeUsd).toBe(425);              // annual fee: auto-applied
    expect(vx.signupBonus?.amount).toBe(75000);     // bonus: proposed only, never written
    expect(report).toMatch(/capital-one-venture-x \| `signupBonus.amount` \| 75000 \| \*\*100000\*\* \| proposed \(not written\)/);
    // Sibling-card comparison blocks never leak into another card's data.
    const byId = (id: string) => staged.find((c) => c.id === id)!;
    const realById = (id: string) => (JSON.parse(realCards) as Card[]).find((c) => c.id === id)!;
    for (const id of ['chase-sapphire-preferred', 'chase-sapphire-reserve', 'chase-freedom-unlimited', 'amex-gold', 'amex-platinum']) expect(byId(id), id).toEqual(realById(id));
    expect(report).not.toMatch(/chase-sapphire-(preferred|reserve) \| `signupBonus/);
    expect(report.match(/^New baseline snapshots.*$/m)![0].split(', ').length).toBe(new Set(report.match(/^New baseline snapshots.*$/m)![0].split(', ')).size);
    expect(staged.find((c) => c.id === 'wells-fargo-active-cash')!.annualFeeUsd).toBe(0);
    expect(existsSync(join(out, 'offline/snapshots/chase-sapphire-preferred.json'))).toBe(true);
    const summary = JSON.parse(readFileSync(join(out, 'watch-summary.json'), 'utf8'));
    expect(summary).toMatchObject({ autoUpdates: 1, proposed: 1, pageChanges: 1, attention: true });
  });
});
