import { describe, expect, it, vi } from 'vitest';
import { adminApi, diffKeys, isStale, slugId, startingRows, validateItem } from './index';
import cards from '../../../public/data/cards.json';
import currencies from '../../../public/data/currencies.json';
import merchants from '../../../public/data/merchants.json';

/** Records every builder call so we can check table, filters and RPC names. */
function mockClient(result: { data?: unknown; error?: { message: string; code?: string } | null } = {}) {
  const calls: unknown[][] = [];
  const res = { data: result.data ?? null, error: result.error ?? null };
  const builder: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order', 'limit', 'range', 'upsert', 'update', 'delete']) builder[m] = (...a: unknown[]) => { calls.push([m, ...a]); return builder; };
  builder.then = (ok: (v: typeof res) => unknown) => Promise.resolve(res).then(ok);
  const client = {
    from: (t: string) => { calls.push(['from', t]); return builder; },
    rpc: vi.fn(async (fn: string, args?: unknown) => { calls.push(['rpc', fn, args]); return res; }),
  };
  return { client: client as never, calls };
}
const card = (cards as { id: string }[])[0];

describe('admin api', () => {
  it('uses the exact RPC names and argument names from the migrations', async () => {
    const { client, calls } = mockClient({ data: {} });
    const api = adminApi(client);
    await api.status(); await api.publish(); await api.setGithubPublish('o/r', 't'); await api.setDeployHook('');
    await api.createBotToken('x'); await api.listBotTokens(); await api.revokeBotToken('id1'); await api.decideProposal(3, true);
    expect(calls.map(c => c[1])).toEqual(['admin_status', 'admin_publish', 'admin_set_github_publish', 'admin_set_deploy_hook', 'admin_create_bot_token', 'admin_list_bot_tokens', 'admin_revoke_bot_token', 'admin_decide_proposal']);
    expect(calls[2][2]).toEqual({ p_repo: 'o/r', p_token: 't' });
    expect(calls[7][2]).toEqual({ p_id: 3, p_accept: true, p_value: null, p_note: null });
  });
  it('validates before saving and never writes bad data', async () => {
    const { client, calls } = mockClient();
    const api = adminApi(client);
    const bad = await api.saveItem('card', card.id, { ...card, annualFeeUsd: 'lots' }, 'draft');
    expect(bad.ok).toBe(false);
    expect(calls).toEqual([]);
    const good = await api.saveItem('card', card.id, card, 'published');
    expect(good.ok).toBe(true);
    expect(calls[0]).toEqual(['from', 'catalog_items']);
    expect(calls[1][0]).toBe('upsert');
  });
  it('turns permission errors into plain words', async () => {
    const { client } = mockClient({ error: { message: 'permission denied', code: '42501' } });
    const r = await adminApi(client).status();
    expect(r).toEqual({ ok: false, error: 'Only admins with two-step sign-in can do this.' });
  });
  it('imports starting data in batches without overwriting', async () => {
    const { client, calls } = mockClient();
    const rows = startingRows({ cards: cards as never, currencies: currencies as never, merchants: merchants as never, sources: { 'amex-gold': { urls: ['https://example.com'] } } });
    const r = await adminApi(client).importStartingData(rows);
    expect(r.ok && r.data).toBe(rows.length);
    const ups = calls.filter(c => c[0] === 'upsert');
    expect(ups.length).toBe(Math.ceil(rows.length / 500));
    expect(ups[0][2]).toEqual({ onConflict: 'kind,id', ignoreDuplicates: true });
    for (const row of rows) expect(validateItem(row.kind, row.id, row.data).ok, `${row.kind}/${row.id}`).toBe(true);
  });
});

describe('admin helpers', () => {
  it('checks ids and the id inside the data', () => {
    expect(validateItem('card', 'Bad Id', card).ok).toBe(false);
    expect(validateItem('card', 'other-id', card).ok).toBe(false);
    expect(validateItem('source', 'x', { urls: ['not a url'] }).ok).toBe(false);
  });
  it('slugs, diffs and flags stale cards', () => {
    expect(slugId('Disney+')).toBe('disney-plus');
    expect(diffKeys({ a: 1, b: 2 }, { a: 1, b: 3, c: 1 })).toEqual(['b', 'c']);
    expect(isStale({ kind: 'card', data: { lastVerified: '2026-01-01' } }, '2026-12-09')).toBe(true);
    expect(isStale({ kind: 'card', data: { lastVerified: '2026-12-01' } }, '2026-12-09')).toBe(false);
    expect(isStale({ kind: 'merchant', data: {} }, '2026-12-09')).toBe(false);
  });
});
