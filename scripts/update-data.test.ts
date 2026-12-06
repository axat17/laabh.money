// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { htmlToText } from './lib/html';
import { isAllowed, parseRobots } from './lib/robots';
import { diffCards, formatReport } from './lib/diff';
import { mergeCard, staleCards } from './lib/merge';
import { callClaude, parseLlmOutput } from './lib/extract';
import { createFetcher } from './lib/fetcher';
import { parseArgs } from './update-data';
import type { Card } from '../src/lib/schema';

const card = (o: Partial<Card> = {}): Card => ({
  id: 'x', name: 'X', issuer: 'I', network: 'visa', annualFeeUsd: 95, currency: 'Pts', currencyId: 'p', rewardType: 'points',
  status: 'open', tags: [], foreignTxFeePct: 0, rotatingSchedule: [], applicationRules: [], firstYearAnnualFeeWaived: false,
  pointValueCents: 1, baseEarn: 1, earn: [], benefits: [], sources: [{ url: 'https://i.com/x' }], lastVerified: '2026-01-01',
  confidence: 'from-training-needs-check', ...o,
} as Card);

describe('htmlToText', () => {
  it('strips scripts/tags and decodes entities', () => {
    const t = htmlToText('<head><title>t</title></head><body><script>evil()</script><p>Fee&nbsp;is &amp; $95</p><ul><li>a</li><li>b</li></ul></body>');
    expect(t).toBe('Fee is & $95\na\nb');
  });
});

describe('robots', () => {
  const txt = 'User-agent: *\nDisallow: /private\nAllow: /private/ok\nCrawl-delay: 3\n\nUser-agent: LaabhBot\nDisallow: /nobot$\n';
  it('prefers specific agent group', () => {
    const r = parseRobots(txt, 'LaabhBot (+https://laabh.money)');
    expect(isAllowed(r, '/nobot')).toBe(false);
    expect(isAllowed(r, '/private')).toBe(true);
  });
  it('falls back to * with longest-match allow', () => {
    const r = parseRobots(txt, 'Other');
    expect(isAllowed(r, '/private/x')).toBe(false);
    expect(isAllowed(r, '/private/ok')).toBe(true);
    expect(r.crawlDelaySec).toBe(3);
  });
});

describe('diff', () => {
  it('reports field changes with numeric deltas, ignores lastVerified', () => {
    const a = card({ benefits: [{ id: 'u', name: 'U', valueUsd: 10, period: 'monthly', resetBasis: 'calendar', description: 'd', enrollmentRequired: false }] });
    const b = card({ annualFeeUsd: 120, lastVerified: '2026-06-01', benefits: [{ ...a.benefits[0], valueUsd: 15 }] });
    const d = diffCards([a], [b, card({ id: 'y' })]);
    expect(d.added).toEqual(['y']);
    const f = d.changed[0].fields;
    expect(f.find((x) => x.path === 'annualFeeUsd')?.delta).toBe(25);
    expect(f.find((x) => x.path === 'benefits.u.valueUsd')?.delta).toBe(5);
    expect(f.some((x) => x.path === 'lastVerified')).toBe(false);
    expect(formatReport(d)).toContain('annualFeeUsd');
  });
});

describe('merge', () => {
  const fetched = [{ url: 'https://i.com/x', kind: 'issuer' as const, text: 't' }, { url: 'https://agg.com/x', kind: 'aggregator' as const, text: 't' }];
  it('verified only when an issuer source is cited', () => {
    const ok = parseLlmOutput(JSON.stringify({ card: { annualFeeUsd: 100 }, fieldSources: { annualFeeUsd: 'https://i.com/x' } }));
    const m = mergeCard('x', card(), ok.raw, ok.parsed, fetched, '2026-12-06');
    expect(m.card.confidence).toBe('verified');
    expect(m.card.annualFeeUsd).toBe(100);
    expect(m.card.tags).toEqual([]);
    const agg = parseLlmOutput(JSON.stringify({ card: { annualFeeUsd: 100 }, fieldSources: { annualFeeUsd: 'https://agg.com/x' } }));
    const m2 = mergeCard('x', card(), agg.raw, agg.parsed, fetched, '2026-12-06');
    expect(m2.card.confidence).toBe('from-training-needs-check');
    expect(m2.card.lastVerified).toBe('2026-01-01');
    expect(m2.card.sources.map((s) => s.url)).toContain('https://agg.com/x');
  });
  it('rejects a merged card that is invalid (new card missing fields)', () => {
    const p = parseLlmOutput('{"card":{"name":"Only"}}');
    expect(() => mergeCard('n', undefined, p.raw, p.parsed, fetched, '2026-12-06')).toThrow();
  });
  it('finds stale cards', () => {
    expect(staleCards([card(), card({ id: 'f', lastVerified: '2026-12-01' })], new Date('2026-12-06')).map((s) => s.id)).toEqual(['x']);
  });
});

describe('LLM output validation', () => {
  it('strips nulls and tolerates fences', () => {
    const p = parseLlmOutput('Here:\n```json\n{"card":{"annualFeeUsd":0,"signupBonus":null},"fieldSources":{}}\n```');
    expect(p.raw).toEqual({ annualFeeUsd: 0 });
  });
  it('rejects bad values', () => {
    expect(() => parseLlmOutput('{"card":{"annualFeeUsd":-5}}')).toThrow();
    expect(() => parseLlmOutput('{"card":{"network":"diners"}}')).toThrow();
    expect(() => parseLlmOutput('{"card":{},"fieldSources":{"a":"not a url"}}')).toThrow();
    expect(() => parseLlmOutput('no json')).toThrow();
  });
  it('callClaude uses mocked SDK', async () => {
    const create = vi.fn().mockResolvedValue({ content: [{ type: 'text', text: '{"card":{}}' }] });
    expect(await callClaude({ messages: { create } }, 'p')).toBe('{"card":{}}');
    expect(create.mock.calls[0][0].model).toBe('claude-sonnet-5-5');
  });
});

describe('fetcher', () => {
  const opts = { userAgent: 'LaabhBot', respectRobotsTxt: true, minDelayMsPerHost: 0, timeoutMs: 1000, retries: 1, maxBytesPerPage: 1e6, sleep: async () => {} };
  it('obeys robots, retries 5xx, converts html', async () => {
    let n = 0;
    const fetchImpl = vi.fn(async (u: any) => {
      const url = String(u);
      if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nDisallow: /secret');
      if (url.endsWith('/flaky')) return ++n === 1 ? new Response('', { status: 503 }) : new Response('<p>hi</p>', { headers: { 'content-type': 'text/html' } });
      return new Response('x');
    }) as unknown as typeof fetch;
    const f = createFetcher({ ...opts, fetchImpl });
    expect(await f('https://a.com/secret')).toMatchObject({ ok: false, reason: 'disallowed by robots.txt' });
    expect(await f('https://a.com/flaky')).toMatchObject({ ok: true, text: 'hi' });
  });
});

describe('args', () => {
  it('dry-run default, write needs key', () => {
    expect(parseArgs([], true).write).toBe(false);
    expect(() => parseArgs(['--write'], false)).toThrow();
    expect(parseArgs(['--card', 'a', '--card', 'b', '--write'], true).cards).toEqual(['a', 'b']);
  });
});
