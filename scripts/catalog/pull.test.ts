import { cpSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mergeKind, newerCard, pull, slug, type Row } from './pull';

const DATA = join(__dirname, '../../public/data');
const copy = () => { const d = mkdtempSync(join(tmpdir(), 'pp-pull-test-')); cpSync(DATA, d, { recursive: true }); return d; };
const cards = JSON.parse(readFileSync(join(DATA, 'cards.json'), 'utf8')) as Record<string, unknown>[];
const fakeFetch = (rows: Row[] | Error, status = 200) => (async () => {
  if (rows instanceof Error) throw rows;
  return new Response(JSON.stringify(rows), { status });
}) as unknown as typeof fetch;
const silent = () => {};

describe('catalog pull (build time)', () => {
  it('merges published rows into the committed order', () => {
    const edited = { ...cards[1], annualFeeUsd: 1 };
    const out = mergeKind('card', cards.slice(0, 3), [{ kind: 'card', id: String(cards[1].id), data: edited }, { kind: 'card', id: String(cards[0].id), data: cards[0] }, { kind: 'card', id: 'zz-new', data: { ...cards[0], id: 'zz-new' } }])!;
    expect(out.map(c => c.id)).toEqual([cards[0].id, cards[1].id, 'zz-new']);
    expect(out[1].annualFeeUsd).toBe(1);
    expect(mergeKind('currency', [], [])).toBeNull();
    expect(slug('Sam’s Club+')).toBe('sam-s-club-plus');
  });
  it('skips without Supabase env and falls back on errors or empty results', async () => {
    const dir = copy();
    expect(await pull({ dir, log: silent })).toBe('skipped');
    expect(await pull({ dir, url: 'https://x.supabase.co', key: 'k', fetchImpl: fakeFetch(new Error('offline')), log: silent })).toBe('fallback');
    expect(await pull({ dir, url: 'https://x.supabase.co', key: 'k', fetchImpl: fakeFetch([]), log: silent })).toBe('fallback');
    expect(await pull({ dir, url: 'https://x.supabase.co', key: 'k', fetchImpl: fakeFetch([], 500), log: silent })).toBe('fallback');
    expect(readFileSync(join(dir, 'cards.json'), 'utf8')).toBe(readFileSync(join(DATA, 'cards.json'), 'utf8'));
  });
  it('rejects invalid published data and keeps the committed JSON', async () => {
    const dir = copy();
    const bad: Row[] = [{ kind: 'card', id: String(cards[0].id), data: { ...cards[0], annualFeeUsd: 'free' } }];
    expect(await pull({ dir, url: 'https://x.supabase.co', key: 'k', fetchImpl: fakeFetch(bad), log: silent })).toBe('fallback');
    expect(readFileSync(join(dir, 'cards.json'), 'utf8')).toBe(readFileSync(join(DATA, 'cards.json'), 'utf8'));
  });
  it('writes valid published changes', async () => {
    const dir = copy();
    const rows: Row[] = cards.map(c => ({ kind: 'card', id: String(c.id), data: c.id === cards[0].id ? { ...c, annualFeeUsd: Number(c.annualFeeUsd) + 1 } : c }));
    expect(await pull({ dir, url: 'https://x.supabase.co', key: 'k', fetchImpl: fakeFetch(rows), log: silent })).toBe('pulled');
    expect(JSON.parse(readFileSync(join(dir, 'cards.json'), 'utf8'))[0].annualFeeUsd).toBe(Number(cards[0].annualFeeUsd) + 1);
  });
  it('works when the address already ends in /rest/v1/', async () => {
    const urls: string[] = [];
    await pull({ dir: copy(), url: 'https://x.supabase.co/rest/v1/', key: 'k', log: silent, fetchImpl: (async (u: string) => { urls.push(String(u)); return new Response('[]'); }) as never });
    expect(urls[0]).toMatch(/^https:\/\/x\.supabase\.co\/rest\/v1\/catalog_items/);
  });
  it('an older database copy never undoes a newer correction, and keeps brand markers', () => {
    const now = { id: 'a', lastVerified: '2026-12-23', annualFeeUsd: 0 }, old = { id: 'a', lastVerified: '2025-10-01', annualFeeUsd: 95 };
    expect(newerCard(now, old)).toBe(now);
    const e = { category: 'hotels', multiplier: 7, note: 'Hilton hotels' };
    expect(newerCard({ lastVerified: '1', earn: [{ ...e, brand: 'hilton' }] }, { lastVerified: '1', earn: [e] }).earn[0].brand).toBe('hilton');
  });
});
