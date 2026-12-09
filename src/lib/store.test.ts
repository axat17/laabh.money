import { describe, expect, it } from 'vitest';
import { actions, createWalletStore, decodeWallet, emptyWallet, encodeWallet, exportJson, importJson, loadWallet, mergeWallets, migrate, readShareCode, readShareParam, shareUrl, STORAGE_KEY, LEGACY_STORAGE_KEY, migrateLegacyKeys, withoutShareCode, type KV } from './store';

const mem = (): KV & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }; };
const full = () => {
  let w = emptyWallet();
  w = actions.addCard(w, 'amex-gold'); w = actions.addCard(w, 'chase-sapphire-preferred');
  w = actions.setOpenDate(w, 'amex-gold', '2024-02-29');
  w = actions.toggleUsed(w, 'amex-gold|uber-cash|2026-12');
  w = actions.setBalance(w, 'amex-mr', 50000);
  w = actions.setBonus(w, 'amex-gold', { startDate: '2026-11-01', spentUsd: 500 });
  w = actions.setSpend(w, { groceries: 600, dining: 300 });
  return actions.setSettings(w, { valuation: 'high', cppOverrides: { 'amex-mr': 2 }, leadDays: [14, 3, 1] });
};

describe('share link', () => {
  it('round-trips the full wallet (minus banner flag)', () => {
    const w = full();
    expect(decodeWallet(encodeWallet(w))).toEqual(w);
    expect(decodeWallet(encodeWallet(emptyWallet()))).toEqual(emptyWallet());
  });
  it('handles unicode and url-safe output', () => {
    const w = actions.addCard(emptyWallet(), 'café-ñ-カード');
    const code = encodeWallet(w);
    expect(code).toMatch(/^1\.[A-Za-z0-9_-]+$/);
    expect(decodeWallet(code)!.cardIds).toEqual(['café-ñ-カード']);
  });
  it('rejects malformed input without throwing', () => {
    for (const bad of ['', 'garbage', '1.', '1.!!!', '1.' + btoa('not json'), '2.e30', '1.' + btoa('[1,2]'), '1.' + 'A'.repeat(30000)]) expect(decodeWallet(bad)).toBeNull();
  });
  it('sanitises hostile payloads', () => {
    const code = '1.' + btoa(JSON.stringify({ cardIds: 'x', openDates: { a: 'nope', b: '2024-01-01' }, used: { k: false, j: true } })).replace(/=+$/, '');
    const w = decodeWallet(code)!;
    expect(w.cardIds).toEqual([]); expect(w.openDates).toEqual({ b: '2024-01-01' }); expect(w.used).toEqual({ j: true });
  });
  it('keeps the cards in the URL fragment, never in the query string the server sees', () => {
    const url = shareUrl(full(), { origin: 'https://perkpilot.app', pathname: '/' });
    expect(url).toMatch(/^https:\/\/perkpilot\.app\/#\/load\?w=1\.[\w-]+$/);
    const u = new URL(url);
    expect(u.search).toBe('');
    expect(readShareCode(u)).toEqual({ code: encodeWallet(full()), legacy: false });
    expect(readShareParam('?x=1')).toBeNull();
  });
  it('still accepts old ?w= links and strips the code from the address', () => {
    const code = encodeWallet(full());
    const old = new URL(`https://axat17.github.io/laabh.money/?w=${code}#/wallet`);
    expect(readShareCode(old)).toEqual({ code, legacy: true });
    expect(readShareCode(new URL('https://perkpilot.app/#/which-card'))).toBeNull();
    expect(withoutShareCode(old.href)).toBe('https://axat17.github.io/laabh.money/#/wallet');
    expect(withoutShareCode(`https://perkpilot.app/#/load?w=${code}`)).toBe('https://perkpilot.app/#/');
    expect(withoutShareCode(`https://perkpilot.app/?a=1&w=${code}#/x?w=${code}&b=2`)).toBe('https://perkpilot.app/?a=1#/x?b=2');
  });
});

describe('Laabh → PerkPilot rename', () => {
  it('reads the old laabh.v1 wallet once and moves it to perkpilot.v1', () => {
    const s = mem();
    s.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ v: 1, cardIds: ['amex-gold'] }));
    expect(STORAGE_KEY).toBe('perkpilot.v1');
    expect(loadWallet(s).wallet.cardIds).toEqual(['amex-gold']);
    expect(s.m.has(LEGACY_STORAGE_KEY)).toBe(false);
    expect(JSON.parse(s.m.get(STORAGE_KEY)!).cardIds).toEqual(['amex-gold']);
    expect(createWalletStore(s).getState().cardIds).toEqual(['amex-gold']);
  });
  it('never lets the old key overwrite newer PerkPilot data', () => {
    const s = mem();
    s.setItem(STORAGE_KEY, JSON.stringify({ v: 1, cardIds: ['apple-card'] }));
    s.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ v: 1, cardIds: ['amex-gold'] }));
    expect(loadWallet(s).wallet.cardIds).toEqual(['apple-card']);
  });
  it('moves the other laabh.* keys (theme, tool choices) without overwriting', () => {
    const m = new Map<string, string>([['laabh.theme', 'dark'], ['laabh.trip.mode', 'x'], ['perkpilot.trip.mode', 'y'], ['other', '1']]);
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); },
      get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null };
    expect(migrateLegacyKeys(st)).toBe(1);
    expect(Object.fromEntries(m)).toEqual({ 'perkpilot.theme': 'dark', 'perkpilot.trip.mode': 'y', other: '1' });
    expect(migrateLegacyKeys(null)).toBe(0);
  });
});

describe('persistence & migration', () => {
  it('saves and reloads', () => {
    const s = mem(); const st = createWalletStore(s);
    st.update(w => actions.addCard(w, 'amex-gold'));
    expect(loadWallet(s).wallet.cardIds).toEqual(['amex-gold']);
    expect(JSON.parse(s.m.get(STORAGE_KEY)!).v).toBe(1);
  });
  it('tolerates corruption and keeps a backup', () => {
    const s = mem(); s.setItem(STORAGE_KEY, '{oops');
    const r = loadWallet(s);
    expect(r.corrupt).toBe(true); expect(r.wallet).toEqual(emptyWallet());
    expect(s.m.get(STORAGE_KEY + '.corrupt')).toBe('{oops');
  });
  it('migrates partial/legacy/invalid state, salvaging valid fields', () => {
    expect(migrate(null)).toEqual(emptyWallet());
    expect(migrate([1])).toEqual(emptyWallet());
    expect(migrate({}).settings.leadDays).toEqual([7, 1]);
    const m = migrate({ v: 0, cardIds: ['a', 'a', 'b'], balances: { x: 5, y: -1, z: 'q' }, settings: { valuation: 'bogus', leadDays: [3] } });
    expect(m.cardIds).toEqual(['a', 'b']);
    expect(m.balances).toEqual({ x: 5 });
    expect(m.settings.valuation).toBe('default'); expect(m.settings.leadDays).toEqual([3]);
  });
  it('works without storage and when saving throws', () => {
    const st = createWalletStore(null); st.update(w => actions.addCard(w, 'x')); expect(st.getState().cardIds).toEqual(['x']);
    const bad: KV = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    const st2 = createWalletStore(bad); st2.update(w => actions.addCard(w, 'x'));
    expect(st2.getMeta().saveFailed).toBe(true);
  });
  it('clear wipes everything', () => {
    const s = mem(); const st = createWalletStore(s); st.replace(full()); st.clear();
    expect(st.getState()).toEqual(emptyWallet()); expect(s.m.has(STORAGE_KEY)).toBe(false);
  });
  it('notifies subscribers', () => {
    const st = createWalletStore(null); let n = 0; const un = st.subscribe(() => n++);
    st.update(w => actions.addCard(w, 'x')); st.update(w => actions.addCard(w, 'x')); un(); st.update(w => actions.addCard(w, 'y'));
    expect(n).toBe(1);
  });
});

describe('export/import', () => {
  it('round-trips', () => {
    const w = full();
    const r = importJson(exportJson(w));
    expect(r.ok && r.wallet).toEqual(w);
  });
  it('rejects invalid files', () => {
    expect(importJson('nope').ok).toBe(false);
    expect(importJson('[]').ok).toBe(false);
    expect(importJson(JSON.stringify({ cardIds: [1] })).ok).toBe(false);
    expect(importJson(JSON.stringify({ openDates: { a: 'x' } })).ok).toBe(false);
  });
});

describe('actions & merge', () => {
  it('removing a card drops its dependent data', () => {
    const w = actions.removeCard(full(), 'amex-gold');
    expect(w.cardIds).toEqual(['chase-sapphire-preferred']);
    expect(w.openDates).toEqual({}); expect(w.used).toEqual({}); expect(w.bonusProgress).toEqual({});
  });
  it('merge unions and keeps existing values on conflict', () => {
    const base = actions.setBalance(actions.addCard(emptyWallet(), 'a'), 'cash', 10);
    const inc = actions.setBalance(actions.addCard(actions.addCard(emptyWallet(), 'b'), 'a'), 'cash', 99);
    const m = mergeWallets(base, inc);
    expect(m.cardIds).toEqual(['a', 'b']); expect(m.balances.cash).toBe(10);
  });
  it('rejects invalid open dates', () => {
    expect(actions.setOpenDate(emptyWallet(), 'a', '2026-02-30').openDates).toEqual({});
  });
});

describe('v5 fields: migration, share links, sync merge', () => {
  it('a pre-v5 wallet (no usage/subscriptions) still loads with empty defaults', () => {
    const m = migrate({ v: 1, cardIds: ['amex-gold'], used: { 'amex-gold|uber-cash|2026-12': true }, settings: { valuation: 'high' } });
    expect(m.usage).toEqual({}); expect(m.subscriptions).toEqual({}); expect(m.used['amex-gold|uber-cash|2026-12']).toBe(true); expect(m.settings.baselinePct).toBe(2);
  });
  it('bad usage entries are dropped, good ones kept', () => {
    const m = migrate({ usage: { a: { date: '2026-01-02', valueUsd: 5 }, b: { date: 'nope', valueUsd: 5 }, c: 4 }, subscriptions: { n: { monthlyUsd: 9.99 }, z: { monthlyUsd: -1 } } });
    expect(Object.keys(m.usage)).toEqual(['a']); expect(Object.keys(m.subscriptions)).toEqual(['n']);
  });
  it('an old backup file imports and a new one round-trips', () => {
    const old = JSON.stringify({ app: 'perkpilot', v: 1, cardIds: ['a'], openDates: {}, used: {}, balances: {}, bonusProgress: {}, spendProfile: {}, settings: {} });
    expect(importJson(old).ok).toBe(true);
    const w = actions.setSubscription(actions.toggleUsedWith(actions.addCard(emptyWallet(), 'a'), 'a|b|2026-01', { date: '2026-01-05', valueUsd: 12 }), 'netflix', 17.99);
    const back = importJson(exportJson(w));
    expect(back.ok && back.wallet.usage['a|b|2026-01'].valueUsd).toBe(12);
    expect(decodeWallet(encodeWallet(w))!.subscriptions.netflix.monthlyUsd).toBe(17.99);
  });
  it('the daily "Today" dismissal is not put in secret links', () => {
    const w = actions.setSettings(emptyWallet(), { todayDismissed: '2026-12-09' });
    expect(decodeWallet(encodeWallet(w))!.settings.todayDismissed).toBeUndefined();
  });
  it('mergeWallets unions usage and subscriptions (base wins)', () => {
    const a = actions.toggleUsedWith(emptyWallet(), 'k1', { date: '2026-01-01', valueUsd: 1 });
    const b = actions.setSubscription(actions.toggleUsedWith(emptyWallet(), 'k2', { date: '2026-02-01', valueUsd: 2 }), 'x', 5);
    const m = mergeWallets(a, b);
    expect(Object.keys(m.usage).sort()).toEqual(['k1', 'k2']); expect(m.subscriptions.x.monthlyUsd).toBe(5);
  });
});
