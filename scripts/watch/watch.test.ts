// @vitest-environment node
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Card } from '../../src/lib/schema';
import { htmlToText } from '../lib/html';
import { isAllowed, parseRobots } from '../lib/robots';
import { createFetcher, fetchWithFallback, looksEmpty, readLimited, retryAfterMs } from './fetch';
import { buildNameIndex, cardNames, runExtractor, type ExtractorSpec } from './extract';
import { matchNews, parseFeed } from './rss';
import { comparePage, mergeSnapshot, snapshotPage } from './snapshot';
import { keywordWindows, normalizeText, wordDiff } from './text';
import { checkConfig, isDue, parseArgs, run, type WatchConfig } from './run';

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
  const txt = 'User-agent: *\nDisallow: /private\nAllow: /private/ok\nCrawl-delay: 3\n\nUser-agent: PerkPilotBot\nDisallow: /nobot$\n';
  it('prefers the specific agent group', () => {
    const r = parseRobots(txt, 'PerkPilotBot/1.0 (+https://perkpilot.app)');
    expect(isAllowed(r, '/nobot')).toBe(false);
    expect(isAllowed(r, '/private')).toBe(true);
  });
  it('falls back to * with longest-match allow and crawl-delay', () => {
    const r = parseRobots(txt, 'Other');
    expect(isAllowed(r, '/private/x')).toBe(false);
    expect(isAllowed(r, '/private/ok')).toBe(true);
    expect(r.crawlDelaySec).toBe(3);
  });
  const opts = { userAgent: 'PerkPilotBot/1.0 (+https://perkpilot.app)', respectRobotsTxt: true, minDelayMsPerHost: 0, timeoutMs: 1000, retries: 1, maxBytesPerPage: 1e6, sleep: async () => {} };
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
    expect(headers['user-agent']).toBe('PerkPilotBot/1.0 (+https://perkpilot.app)');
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


// ------------------------------------------------------------------ v2: strategies, scoring, discovery, CFPB, payload
import { analyzePage, extractBlobs, matchCredit, sliceBalanced, structuredStrategy, tableStrategy, textStrategy, type Candidate } from './strategies';
import { mapCategory, parseFacts } from './parse';
import { decide, dropBoilerplate, finalizeProposals, proposalsFor, type Proposal } from './score';
import { dice, matchListed, nameTokens, notACard, parseListing, slugId, type IssuersFile } from './discover';
import { findCsvLink, parseCsv, readTccp, cfpbCandidates } from './cfpb';
import { fetchRows, submit, supaEnv } from './supabase';

const allCards: Card[] = JSON.parse(readFileSync(join(__dirname, '../../public/data/cards.json'), 'utf8'));
const srcCfg: WatchConfig = JSON.parse(fx('../sources.json'));
const nameIdx = buildNameIndex(allCards.map((c) => ({ id: c.id, names: cardNames(c.name, srcCfg.cards[c.id]?.aliases) })));
const cardById = (id: string) => allCards.find((c) => c.id === id)!;
const ctxFor = (id: string) => ({ card: cardById(id), names: nameIdx });
const fields = (cs: Candidate[]) => cs.map((c) => `${c.field}=${JSON.stringify(c.value)}`);

describe('parseFacts (rule-based reading)', () => {
  const f = (t: string) => parseFacts(t).map((x) => `${x.field}=${JSON.stringify(x.value)}`);
  it('annual fee forms, including "$0 intro ... then $95" (never read as $0)', () => {
    expect(f('$95 annual fee')).toEqual(['annualFeeUsd=95']);
    expect(f('Annual fee: $550')).toEqual(['annualFeeUsd=550']);
    expect(f('No annual fee')).toEqual(['annualFeeUsd=0']);
    expect(f('$0 intro annual fee for the first year, then $95.')).toEqual(['annualFeeUsd=95', 'firstYearAnnualFeeWaived=true']);
  });
  it('signup bonus: points, miles, cash; needs spend and months in the same sentence', () => {
    expect(f('Earn 60,000 bonus points after you spend $4,000 on purchases in the first 3 months.')).toEqual(['signupBonus.amount=60000', 'signupBonus.unit="points"', 'signupBonus.spendUsd=4000', 'signupBonus.months=3']);
    expect(f('Earn 75,000 bonus miles after you spend $4,000 within the first six months')).toContain('signupBonus.unit="miles"');
    expect(f('Earn a $200 cash rewards bonus after spending $500 in purchases in the first 3 months')).toEqual(['signupBonus.amount=200', 'signupBonus.unit="usd"', 'signupBonus.spendUsd=500', 'signupBonus.months=3']);
    expect(f('Earn 60,000 points. Terms apply.')).toEqual([]);
  });
  it('foreign transaction fee and intro APR', () => {
    expect(f('No foreign transaction fees')).toEqual(['foreignTxFeePct=0']);
    expect(f('3% of each transaction in U.S. dollars foreign transaction fee')).toEqual(['foreignTxFeePct=3']);
    expect(f('0% intro APR on purchases')).toEqual(['introApr=true']);
  });
  it('earn rates map to one category or are skipped', () => {
    expect(f('Earn 4X points at U.S. supermarkets')).toEqual(['earn.groceries=4']);
    expect(f('3% cash back on dining')).toEqual(['earn.dining=3']);
    expect(f('Earn 2X miles on every purchase')).toEqual(['baseEarn=2']);
    expect(f('5% cash back on rotating quarterly categories')).toEqual([]);
    expect(f('3X on flights and hotels')).toEqual([]); // two categories: not confident
    expect(mapCategory('flights booked directly with airlines or through Amex Travel')).toBe('flights');
  });
  it('credits with period; signup bonus cash is not a credit', () => {
    expect(f('$15 in Uber Cash each month')).toEqual(['credit={"valueUsd":15,"period":"monthly","name":"uber cash"}']);
    expect(f('$300 annual travel credit')).toEqual(['credit={"valueUsd":300,"period":"annual","name":"travel"}']);
    expect(f('Earn a $250 statement credit after you spend $1,000 in the first 3 months')).not.toContain(expect.stringMatching(/^credit=/));
  });
  it('credits are matched to catalog benefits by name; unknown ones become observations', () => {
    const plat = cardById('amex-platinum');
    expect(matchCredit(plat, { valueUsd: 15, period: 'monthly', name: 'uber cash' })).toEqual({ field: 'benefits.uber-cash', value: 15 });
    expect(matchCredit(plat, { valueUsd: 99, period: 'annual', name: 'mystery perk' })).toHaveProperty('observation');
  });
});

describe('strategy (a): structured data', () => {
  const html = fx('usbank-altitude-go.html');
  it('reads JSON-LD, __NEXT_DATA__, window.__INITIAL_STATE__ and data-* attributes', () => {
    const blobs = extractBlobs(html).map((b) => b.source);
    expect(blobs).toEqual(expect.arrayContaining(['json-ld', '__NEXT_DATA__', '__INITIAL_STATE__', 'data-attr']));
    const cs = structuredStrategy('https://u', html, ctxFor('usbank-altitude-go'));
    expect(fields(cs)).toEqual(expect.arrayContaining(['annualFeeUsd=0', 'foreignTxFeePct=0', 'signupBonus.amount=25000', 'signupBonus.spendUsd=1000', 'earn.dining=4']));
  });
  it('skips product objects of sibling cards (Altitude Connect $95 / 50,000)', () => {
    const cs = structuredStrategy('https://u', html, ctxFor('usbank-altitude-go'));
    expect(fields(cs)).not.toContain('annualFeeUsd=95');
    expect(fields(cs)).not.toContain('signupBonus.amount=50000');
    // ...and from the sibling's point of view only its own object counts.
    const other = structuredStrategy('https://u', html, ctxFor('usbank-altitude-connect'));
    expect(fields(other)).toContain('annualFeeUsd=95');
    expect(fields(other)).not.toContain('signupBonus.amount=25000');
  });
  it('balanced JSON slicing is string-aware', () => {
    const s = 'x = {"a":"}{","b":[1,{"c":2}]}; rest';
    expect(JSON.parse(sliceBalanced(s, 4)!)).toEqual({ a: '}{', b: [1, { c: 2 }] });
    expect(sliceBalanced('{"open": ', 0)).toBeUndefined();
  });
});

describe('strategy (c): tables and definition lists', () => {
  it('two-column table, <dl>, and label/value lines', () => {
    const html = '<table><tr><th>Annual fee</th><td>$0 intro annual fee for the first year, then $95</td></tr><tr><th>Foreign transaction fee</th><td>None</td></tr></table><dl><dt>Intro APR</dt><dd>0% for 15 months</dd></dl>';
    const cs = tableStrategy('https://u', html, htmlToText(html), ctxFor('citi-strata-premier'));
    expect(fields(cs)).toEqual(expect.arrayContaining(['annualFeeUsd=95', 'firstYearAnnualFeeWaived=true', 'foreignTxFeePct=0', 'introApr=true']));
    const lines = tableStrategy('https://u', '', 'Rates\nAnnual fee\n$550\nOther', ctxFor('citi-strata-premier'));
    expect(fields(lines)).toEqual(['annualFeeUsd=550']);
  });
  it('comparison table: uses only this card\'s column; skipped when the card is not in it', () => {
    const html = fx('usbank-altitude-go.html');
    const go = tableStrategy('https://u', html, htmlToText(html), ctxFor('usbank-altitude-go'));
    expect(fields(go)).not.toContain('annualFeeUsd=95');
    const connect = tableStrategy('https://u', html, htmlToText(html), ctxFor('usbank-altitude-connect'));
    expect(fields(connect.filter((c) => c.own))).toEqual(expect.arrayContaining(['annualFeeUsd=95', 'signupBonus.amount=50000']));
    expect(tableStrategy('https://u', html.replace(/Altitude Go<\/th>/, 'Other</th>'), '', ctxFor('chase-sapphire-preferred')).filter((c) => c.own)).toEqual([]);
  });
});

describe('strategy (b): attribution — a CSP page mentioning CSR never proposes CSR values', () => {
  it('CSP fixture: only Preferred values, never 100,000 / $795 / $6,000 from the Reserve block', () => {
    const html = fx('chase-sapphire-preferred.html');
    const { candidates } = analyzePage('https://creditcards.chase.com/x', html, htmlToText(html), ctxFor('chase-sapphire-preferred'), srcCfg.cards['chase-sapphire-preferred'].extractors);
    const f = fields(candidates);
    expect(f).not.toContain('signupBonus.amount=100000');
    expect(f).not.toContain('annualFeeUsd=795');
    expect(f).not.toContain('signupBonus.spendUsd=6000');
    const { proposals } = proposalsFor(cardById('chase-sapphire-preferred'), decide(candidates).decisions);
    expect(proposals.filter((p) => JSON.stringify(p.proposedValue).match(/100000|795|6000/))).toEqual([]);
  });
  it('a text that only names CSR yields nothing for CSP', () => {
    expect(textStrategy('https://u', 'Chase Sapphire Reserve: $795 annual fee. Earn 100,000 bonus points after you spend $6,000 in the first 3 months.', ctxFor('chase-sapphire-preferred'))).toEqual([]);
  });
});

describe('agreement scoring', () => {
  const c = (strategy: Candidate['strategy'], value: unknown, own = false, field = 'annualFeeUsd'): Candidate => ({ field, value, strategy, url: 'https://i.com/x', snippet: `${strategy} snippet`, own });
  const one = (cs: Candidate[]) => decide(cs).decisions[0];
  it('high when ≥2 strategies agree, or structured + attribution', () => {
    expect(one([c('text', 95), c('table', 95)])).toMatchObject({ value: 95, confidence: 'high', strategies: ['table', 'text'] });
    expect(one([c('structured', 95, true)]).confidence).toBe('high');
  });
  it('medium for one attributed strategy, low for unattributed or own-resolved conflicts', () => {
    expect(one([c('text', 95, true), c('text', 95)]).confidence).toBe('medium');
    expect(one([c('structured', 95)]).confidence).toBe('low');
    expect(one([c('text', 95, true), c('table', 0)])).toMatchObject({ value: 95, confidence: 'low' });
  });
  it('unresolvable conflict -> no decision, reported', () => {
    const r = decide([c('text', 95), c('table', 0)]);
    expect(r.decisions).toEqual([]);
    expect(r.conflicts).toEqual([{ field: 'annualFeeUsd', values: [95, 0], strategies: ['text', 'table'] }]);
  });
  it('end to end on the structured fixture: 3 strategies agree -> high', () => {
    const html = fx('usbank-altitude-go.html');
    const { candidates } = analyzePage('https://www.usbank.com/x', html, htmlToText(html), ctxFor('usbank-altitude-go'));
    const p = proposalsFor(cardById('usbank-altitude-go'), decide(candidates).decisions).proposals;
    expect(p).toEqual(expect.arrayContaining([expect.objectContaining({ path: ['signupBonus', 'amount'], currentValue: 20000, proposedValue: 25000, confidence: 'high' })]));
    expect(p.find((x) => x.path[0] === 'annualFeeUsd')).toBeUndefined(); // same as catalog: no suggestion
  });
});

describe('proposal payload shape', () => {
  const base: Proposal = { kind: 'card', itemId: 'x', path: ['annualFeeUsd'], currentValue: 95, proposedValue: 125, evidence: 'e', sourceUrl: 'https://i.com/x', confidence: 'medium' };
  it('paths are string arrays (earn/benefit indexes as strings), evidence ≤2000, https only, ≤500, deduped, high first', () => {
    const card = cardById('amex-platinum');
    const d = decide([{ field: 'benefits.uber-cash', value: 20, strategy: 'text', url: 'https://a.com', snippet: 'x'.repeat(5000), own: true },
      { field: 'earn.flights', value: 4, strategy: 'text', url: 'https://a.com', snippet: 's', own: true }]).decisions;
    const ps = proposalsFor(card, d).proposals;
    expect(ps.map((p) => p.path)).toEqual([['benefits', String(card.benefits.findIndex((b) => b.id === 'uber-cash')), 'valueUsd'], ['earn', '0', 'multiplier']]);
    for (const p of ps) expect(p.evidence.length).toBeLessThanOrEqual(2000);
    const many = Array.from({ length: 700 }, (_, i) => ({ ...base, itemId: `c${i}`, confidence: i % 2 ? 'high' as const : 'low' as const }));
    const fin = finalizeProposals([...many, many[0], { ...base, sourceUrl: 'http://x' }, { ...base, itemId: 'Bad Id' }]);
    expect(fin.proposals).toHaveLength(500);
    expect(fin.dropped).toBe(200);
    expect(fin.proposals[0].confidence).toBe('high');
    expect(new Set(fin.proposals.map((p) => p.itemId)).size).toBe(500);
    for (const p of fin.proposals) { expect(p.sourceUrl).toMatch(/^https:\/\//); expect(Array.isArray(p.path)).toBe(true); }
  });
  it('a card without a bonus gets one whole-object proposal only when all four parts were read', () => {
    const card = { ...cardById('citi-double-cash'), signupBonus: undefined } as Card;
    const parts = ['amount', 'unit', 'spendUsd', 'months'].map((k, i) => ({ field: `signupBonus.${k}`, value: [200, 'usd', 1500, 6][i], strategy: 'text' as const, url: 'https://c.com', snippet: 's', own: true }));
    expect(proposalsFor(card, decide(parts).decisions).proposals).toEqual([expect.objectContaining({ path: ['signupBonus'], proposedValue: expect.objectContaining({ amount: 200, unit: 'usd', spendUsd: 1500, months: 6 }) })]);
    expect(proposalsFor(card, decide(parts.slice(0, 3)).decisions).proposals).toEqual([]);
  });
});

describe('new-card discovery', () => {
  const issuers: IssuersFile = JSON.parse(fx('../issuers.json'));
  const chase = issuers.issuers.find((i) => i.id === 'chase')!;
  const catalog = allCards.map((c) => ({ id: c.id, issuer: c.issuer, names: cardNames(c.name, srcCfg.cards[c.id]?.aliases), urls: srcCfg.cards[c.id]?.urls ?? [] }));
  it('issuers.json: https listing URLs and valid patterns for the big issuers', () => {
    for (const i of issuers.issuers) { for (const u of i.listingUrls) expect(u).toMatch(/^https:\/\//); expect(() => new RegExp(i.cardUrlPattern)).not.toThrow(); }
    expect(issuers.issuers.map((i) => i.id)).toEqual(expect.arrayContaining(['amex', 'chase', 'citi', 'capital-one', 'discover', 'wells-fargo', 'boa', 'usbank', 'barclays', 'synchrony', 'bilt', 'apple']));
  });
  it('parses anchors (text, aria-label), JSON-LD lists, drops query strings and generic labels', () => {
    const l = parseListing(fx('chase-listing.html'), 'https://creditcards.chase.com/all-credit-cards', chase);
    const byUrl = Object.fromEntries(l.map((x) => [x.url, x.name]));
    expect(byUrl['https://creditcards.chase.com/rewards-credit-cards/sapphire/preferred']).toBe('Chase Sapphire Preferred Credit Card');
    expect(byUrl['https://creditcards.chase.com/cash-back-credit-cards/freedom/unlimited']).toBe('Chase Freedom Unlimited');
    expect(byUrl['https://creditcards.chase.com/rewards-credit-cards/sapphire/reserve']).toBe('Chase Sapphire Reserve Credit Card');
    expect(byUrl['https://creditcards.chase.com/business-credit-cards/ink/cobalt-plus']).toBe('Cobalt Plus'); // "Learn more" -> URL slug
    expect(Object.keys(byUrl)).not.toContain('https://creditcards.chase.com/all-credit-cards');
  });
  it('fuzzy matching: known by URL or name, Sapphire Lux is new, ids are slugs', () => {
    expect(nameTokens('Chase Sapphire Preferred® Credit Card', 'Chase')).toEqual(['sapphire', 'preferred']);
    expect(dice(['a', 'b'], ['a', 'b'])).toBe(1);
    const m = (name: string, url: string) => matchListed({ name, url }, chase, catalog);
    expect(m('anything', 'https://creditcards.chase.com/rewards-credit-cards/sapphire/preferred/')).toMatchObject({ status: 'known', cardId: 'chase-sapphire-preferred' });
    expect(m('Marriott Bonvoy Boundless® Card', 'https://creditcards.chase.com/travel-credit-cards/marriott-bonvoy/boundless-card')).toMatchObject({ status: 'known', cardId: 'chase-marriott-boundless' });
    expect(m('Chase Sapphire Lux™ Card', 'https://creditcards.chase.com/rewards-credit-cards/sapphire/lux').status).toBe('new');
    expect(slugId('chase', 'Chase Sapphire Lux™ Card', 'Chase')).toBe('chase-sapphire-lux');
  });
  it('offline run proposes the unknown card as path [] with a low-confidence draft', async () => {
    const out = mkdtempSync(join(tmpdir(), 'watch-'));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await run(['--offline', '--out', out, '--today', '2026-12-07', '--no-cfpb', '--no-news'], {});
    log.mockRestore();
    const { p_proposals } = JSON.parse(readFileSync(join(out, 'watch-payload.json'), 'utf8'));
    const lux = p_proposals.find((p: Proposal) => p.itemId === 'chase-sapphire-lux');
    expect(lux).toMatchObject({ kind: 'card', path: [], currentValue: null, confidence: 'low', sourceUrl: 'https://creditcards.chase.com/rewards-credit-cards/sapphire/lux' });
    expect(lux.proposedValue).toMatchObject({ id: 'chase-sapphire-lux', name: 'Chase Sapphire Lux Card', issuer: 'Chase', confidence: 'from-training-needs-check' });
    expect(p_proposals.filter((p: Proposal) => p.path.length === 0).map((p: Proposal) => p.itemId)).not.toContain('chase-sapphire-preferred');
  });
});

describe('CFPB TCCP cross-check', () => {
  it('finds the newest CSV link, parses quoted CSV and loose headers', () => {
    expect(findCsvLink(fx('tccp-page.html'), 'https://www.consumerfinance.gov/x/')).toBe('https://files.consumerfinance.gov/f/documents/cfpb_tccp-data_2025-07.csv');
    expect(parseCsv('a,"b ""q"", c"\r\n1,2\n')).toEqual([['a', 'b "q", c'], ['1', '2']]);
    const t = readTccp(fx('tccp.csv'));
    expect(t.columns).toEqual({ institution: 'Institution Name', product: 'Product Name', annualFee: 'Annual Fee' });
    expect(t.rows).toHaveLength(5);
  });
  it('becomes a 4th strategy for the annual fee', () => {
    const t = readTccp(fx('tccp.csv'));
    expect(cfpbCandidates(cardById('chase-sapphire-preferred'), ['Sapphire Preferred'], t.rows, 'https://f/x.csv')).toEqual([expect.objectContaining({ field: 'annualFeeUsd', value: 95, strategy: 'cfpb', own: true })]);
    expect(cfpbCandidates(cardById('chase-sapphire-reserve'), [], t.rows, 'https://f/x.csv')).toEqual([]);
  });
});

describe('fetcher v2: size limit, Retry-After, render fallback', () => {
  it('stops reading at the byte limit', async () => {
    expect(await readLimited(new Response('x'.repeat(5000)), 100)).toEqual({ text: 'x'.repeat(100), truncated: true });
    expect(retryAfterMs('5')).toBe(5000); expect(retryAfterMs('9999')).toBe(60000); expect(retryAfterMs(null)).toBeUndefined();
  });
  it('429 is retried, then reported as blocked', async () => {
    const waits: number[] = [];
    const f = createFetcher({ userAgent: 'PerkPilotBot/1.0', respectRobotsTxt: false, minDelayMsPerHost: 0, timeoutMs: 1000, retries: 2, maxBytesPerPage: 1e6, random: () => 0,
      sleep: async (ms) => { waits.push(ms); }, fetchImpl: (async () => new Response('', { status: 429, headers: { 'retry-after': '7' } })) as unknown as typeof fetch });
    expect(await f('https://r.com/x')).toMatchObject({ ok: false, blocked: true });
    expect(waits.filter((w) => w >= 7000)).toHaveLength(2);
  });
  it('renders only flagged pages that look empty, and never after a block', async () => {
    const f = createFetcher({ userAgent: 'PerkPilotBot/1.0', respectRobotsTxt: false, minDelayMsPerHost: 0, timeoutMs: 1000, retries: 0, maxBytesPerPage: 1e6, sleep: async () => {},
      fetchImpl: (async (u: any) => (String(u).endsWith('/blocked') ? new Response('', { status: 403 }) : new Response('<div id=root></div>', { headers: { 'content-type': 'text/html' } }))) as unknown as typeof fetch });
    const renderer = vi.fn(async () => `<p>${'Annual fee $95. '.repeat(200)}</p>`);
    expect(looksEmpty('', ['annual fee'])).toBe(true);
    expect(await fetchWithFallback(f, 'https://s.com/a', { render: true, keywords: ['annual fee'], renderer })).toMatchObject({ ok: true, rendered: true });
    expect(await fetchWithFallback(f, 'https://s.com/a', { render: false, keywords: ['annual fee'], renderer })).toMatchObject({ ok: true, rendered: false });
    expect(await fetchWithFallback(f, 'https://s.com/blocked', { render: true, keywords: ['annual fee'], renderer })).toMatchObject({ ok: false, blocked: true });
    expect(renderer).toHaveBeenCalledTimes(1);
  });
});

describe('Supabase I/O', () => {
  it('env: VITE_* names work, non-https URL ignored', () => {
    expect(supaEnv({ VITE_SUPABASE_URL: 'https://p.supabase.co/', VITE_SUPABASE_ANON_KEY: 'anon', PERKPILOT_BOT_TOKEN: 't' })).toEqual({ url: 'https://p.supabase.co', anonKey: 'anon', token: 't' });
    expect(supaEnv({ SUPABASE_URL: 'http://x' }).url).toBeUndefined();
  });
  it('paginates catalog reads with Range headers', async () => {
    const calls: any[] = [];
    const f = (async (u: any, init: any) => { calls.push([String(u), init.headers.Range]); const from = Number(init.headers.Range.split('-')[0]); return new Response(JSON.stringify(from === 0 ? [{ id: 'a', data: {} }, { id: 'b', data: {} }] : [{ id: 'c', data: {} }]), { status: 206 }); }) as unknown as typeof fetch;
    const rows = await fetchRows({ url: 'https://p.co', anonKey: 'k' }, 'card', f, 2);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(calls).toEqual([['https://p.co/rest/v1/catalog_items?kind=eq.card&status=eq.published&select=id,data&order=id.asc', '0-1'], [expect.any(String), '2-3']]);
  });
  it('submits to bot_submit with apikey + bearer and splits >500 proposals', async () => {
    const bodies: any[] = []; let hdr: any;
    const f = (async (u: any, init: any) => { expect(String(u)).toBe('https://p.co/rest/v1/rpc/bot_submit'); hdr = init.headers; bodies.push(JSON.parse(init.body)); return new Response(JSON.stringify({ run: bodies.length, added: 1 })); }) as unknown as typeof fetch;
    const ps = Array.from({ length: 501 }, (_, i) => ({ kind: 'card' as const, itemId: `c${i}`, path: ['annualFeeUsd'], currentValue: 1, proposedValue: 2, evidence: 'e', sourceUrl: 'https://x', confidence: 'low' as const }));
    const r = await submit({ url: 'https://p.co', anonKey: 'anon', token: 'tok' }, { a: 1 }, ps, f);
    expect(r).toHaveLength(2);
    expect(hdr).toMatchObject({ apikey: 'anon', Authorization: 'Bearer anon' });
    expect(bodies[0]).toMatchObject({ p_token: 'tok', p_summary: { a: 1, part: '1/2' } });
    expect(bodies[0].p_proposals).toHaveLength(500);
    expect(bodies[1].p_proposals).toHaveLength(1);
  });
});

describe('config, tiering and end-to-end runs', () => {
  it('sources.json is consistent with the catalog and every regex has one capture group', () => {
    expect(checkConfig(srcCfg, allCards)).toEqual([]);
    for (const w of Object.values(srcCfg.cards)) for (const s of Object.values(w.extractors ?? {})) expect(new RegExp(`${s.pattern}|`).exec('')!.length, s.pattern).toBe(2);
    expect(srcCfg.global.userAgent).toBe('PerkPilotBot/1.0 (+https://perkpilot.app)');
  });
  it('args', () => {
    expect(parseArgs([]).dryRun).toBe(false);
    expect(parseArgs(['--offline']).dryRun).toBe(true);
    expect(parseArgs(['--card', 'a', '--card', 'b', '--limit', '3'])).toMatchObject({ cards: ['a', 'b'], limit: 3 });
    expect(() => parseArgs(['--bogus'])).toThrow();
    expect(() => parseArgs(['--write'])).toThrow(); // v1 option is gone: the bot never writes data files
  });
  it('tiering: premium daily, others once a week on a stable weekday', () => {
    const plat = cardById('amex-platinum'), cheap = card({ id: 'cheap', annualFeeUsd: 0, tags: [] });
    expect(isDue(plat, undefined, '2026-12-07')).toBe('daily');
    const days = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].filter((d) => isDue(cheap, undefined, d));
    expect(days).toHaveLength(1);
    expect(isDue(cheap, { urls: [], tier: 'daily' }, '2026-12-07')).toBe('daily');
  });
  it('dry run without a token: report + payload written, nothing sent, exit 0, data files untouched', async () => {
    const out = mkdtempSync(join(tmpdir(), 'watch-'));
    const realCards = readFileSync(join(__dirname, '../../public/data/cards.json'), 'utf8');
    const net = vi.fn();
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const code = await run(['--offline', '--out', out, '--today', '2028-12-07'], { VITE_SUPABASE_URL: 'https://p.co', VITE_SUPABASE_ANON_KEY: 'anon' }); // far enough ahead that every card needs a fresh look
    log.mockRestore();
    expect(code).toBe(0); expect(net).not.toHaveBeenCalled();
    expect(readFileSync(join(__dirname, '../../public/data/cards.json'), 'utf8')).toBe(realCards);
    const report = readFileSync(join(out, 'watch-report.md'), 'utf8');
    expect(report).toContain('Dry run');
    expect(report).toContain('disallowed by robots.txt');
    const { p_summary, p_proposals } = JSON.parse(readFileSync(join(out, 'watch-payload.json'), 'utf8'));
    expect(p_summary).toMatchObject({ version: 2, dryRun: true, mode: 'offline' });
    expect(p_summary.stale.length).toBeGreaterThan(0);
    expect(Object.keys(p_summary.fetchFailures)).toEqual(expect.arrayContaining(['Discover']));
    expect(p_summary.cfpb).toMatchObject({ rows: 5, unmatchedProducts: ['Chase: Sapphire "Lux" Visa Infinite'] });
    expect(p_proposals.length).toBeLessThanOrEqual(500);
    expect(p_proposals).toEqual(expect.arrayContaining([
      expect.objectContaining({ itemId: 'usbank-altitude-go', path: ['signupBonus', 'amount'], proposedValue: 25000, confidence: 'high' }),
      expect.objectContaining({ itemId: 'capital-one-venture-x', path: ['annualFeeUsd'], currentValue: 395, proposedValue: 425 }),
    ]));
    for (const p of p_proposals) expect(Object.keys(p).sort()).toEqual(['confidence', 'currentValue', 'evidence', 'itemId', 'kind', 'path', 'proposedValue', 'sourceUrl']);
    // CSP/CSR/Gold/Platinum fixtures carry sibling blocks: none of them may produce a suggestion.
    expect(p_proposals.filter((p: Proposal) => /^(chase-sapphire|amex-gold|amex-platinum|chase-freedom-unlimited)/.test(p.itemId) && p.path.length)).toEqual([]);
    expect(p_proposals.find((p: Proposal) => p.itemId === 'wells-fargo-active-cash')).toBeUndefined(); // $0 vs a "$95" compare line -> conflict, no guess
  });
  it('sends with a token; flags "page changed, no value change" on the next run; does not repeat sent suggestions', async () => {
    const out = mkdtempSync(join(tmpdir(), 'watch-')); const cache = mkdtempSync(join(tmpdir(), 'watch-cache-'));
    const page = (fee: string, extra: string) => `<html><body><h1>Chase Sapphire Preferred Credit Card</h1><p>Chase Sapphire Preferred: ${fee} annual fee. Earn 75,000 bonus points after you spend $5,000 on purchases in the first 3 months.</p><p>${extra}</p></body></html>`;
    let html = page('$95', 'Points are worth more with travel.'); const sent: any[] = [];
    const fetchImpl = (async (u: any, init: any) => {
      const url = String(u);
      if (url.endsWith('/rpc/bot_submit')) { sent.push(JSON.parse(init.body)); return new Response('{"run":1,"added":1}'); }
      if (url.includes('/rest/v1/catalog_items')) return new Response('[]', { status: 200 });
      if (url.endsWith('robots.txt')) return new Response('');
      return new Response(html, { headers: { 'content-type': 'text/html' } });
    }) as unknown as typeof fetch;
    const env = { VITE_SUPABASE_URL: 'https://p.co', VITE_SUPABASE_ANON_KEY: 'anon', PERKPILOT_BOT_TOKEN: 'tok' };
    const go = () => run(['--card', 'chase-sapphire-preferred', '--out', out, '--cache', cache, '--today', '2026-12-07'], env, { fetchImpl, renderer: null, sleep: async () => {} });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await go()).toBe(0);
    html = page('$95', 'Points are worth even more with travel partners.');
    expect(await go()).toBe(0);
    html = page('$125', 'Points are worth even more with travel partners.');
    expect(await go()).toBe(0);
    expect(await go()).toBe(0);
    log.mockRestore();
    expect(sent).toHaveLength(4);
    expect(sent[0].p_proposals).toEqual([]);
    expect(sent[1].p_summary.pageChanged).toEqual([expect.objectContaining({ cardId: 'chase-sapphire-preferred' })]);
    expect(sent[2].p_proposals).toEqual([expect.objectContaining({ path: ['annualFeeUsd'], currentValue: 95, proposedValue: 125, confidence: 'medium' })]);
    expect(sent[3].p_proposals).toEqual([]); // already sent: not repeated for 14 days
  });
});

describe('guards against misread pages', () => {
  const cand = (field: string, value: unknown) => (['structured', 'text'] as const).map((strategy) => ({ field, value, strategy, url: 'https://i.com/x', snippet: 's', own: true }));
  const c = card({ earn: [{ category: 'dining', multiplier: 4, rotating: false }], benefits: [
    { id: 'uber', name: 'Uber', valueUsd: 10, period: 'monthly', resetBasis: 'calendar', description: 'd', enrollmentRequired: false }] } as Partial<Card>);
  const props = (field: string, value: unknown) => proposalsFor(c, decide(cand(field, value)).decisions);
  it('never suggests a $0 fee, a yearly total as a monthly credit, or a "total points" rate', () => {
    for (const [f, v] of [['annualFeeUsd', 0], ['benefits.uber', 120], ['earn.dining', 20], ['signupBonus.unit', 'miles']] as const) {
      const r = props(f, v); expect(r.proposals, f).toEqual([]); expect(r.observations.join(), f).toContain('not suggested');
    }
  });
  it('still suggests ordinary changes', () => {
    for (const [f, v] of [['annualFeeUsd', 150], ['benefits.uber', 15], ['earn.dining', 3], ['firstYearAnnualFeeWaived', true]] as const) expect(props(f, v).proposals, f).toHaveLength(1);
  });
  it('drops the same bonus read on three cards of one bank', () => {
    const p = (itemId: string, v: number): Proposal => ({ kind: 'card', itemId, path: ['signupBonus', 'amount'], currentValue: 1, proposedValue: v, evidence: '', sourceUrl: 'https://i.com', confidence: 'high' });
    const r = dropBoilerplate([p('a', 80000), p('b', 80000), p('c', 80000), p('d', 60000)], () => 'Amex');
    expect(r.proposals.map((x) => x.itemId)).toEqual(['d']); expect(r.dropped).toHaveLength(1);
  });
  it('menu links are not cards', () => {
    for (const n of ['Chase for Business (5)', 'Travel cards', 'All Credit Cards']) expect(notACard(n), n).toBe(true);
    expect(notACard('IHG One Rewards Premier Select')).toBe(false);
  });
  it('accepts a project address with a pasted path', () => {
    expect(supaEnv({ VITE_SUPABASE_URL: 'https://p.supabase.co/rest/v1/' }).url).toBe('https://p.supabase.co');
  });
});
