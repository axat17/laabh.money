import { emptyWallet, WalletSchema, type WalletState } from '../store';
import { changedFields, fromRemoteData, merge, parseTimes, sameWallet, toRemoteData, touch, type Stamped } from './merge';

const w = (p: Partial<WalletState> = {}): WalletState => WalletSchema.parse({ ...emptyWallet(), ...p });
const st = (p: Partial<WalletState>, ts: Stamped['ts'] = {}): Stamped => ({ wallet: w(p), ts });

describe('merge', () => {
  it('unions card ids, newer side order first, no duplicates', () => {
    const m = merge(st({ cardIds: ['a', 'b'] }, { cardIds: 10 }), st({ cardIds: ['b', 'c'] }, { cardIds: 20 }));
    expect(m.wallet.cardIds).toEqual(['b', 'c', 'a']);
    expect(m.ts.cardIds).toBe(20);
  });
  it('union of open dates, newer side wins for the same card', () => {
    const local = st({ openDates: { a: '2024-01-05', b: '2023-03-01' } }, { openDates: 50 });
    const remote = st({ openDates: { a: '2022-02-02', c: '2021-07-07' } }, { openDates: 40 });
    expect(merge(local, remote).wallet.openDates).toEqual({ a: '2024-01-05', b: '2023-03-01', c: '2021-07-07' });
    const remoteNewer = { ...remote, ts: { openDates: 60 } };
    expect(merge(local, remoteNewer).wallet.openDates.a).toBe('2022-02-02');
    expect(merge(local, remoteNewer).ts.openDates).toBe(60);
  });
  it('unions ticked free money', () => {
    const m = merge(st({ used: { 'a|x|2026-01': true } }, { used: 1 }), st({ used: { 'a|y|2026-Q1': true } }, { used: 2 }));
    expect(Object.keys(m.wallet.used).sort()).toEqual(['a|x|2026-01', 'a|y|2026-Q1']);
  });
  it('balances / bonus / spend / settings: whole field from the newer side', () => {
    const local = st({ balances: { mr: 100 }, spendProfile: { dining: 50 }, bonusProgress: { a: { startDate: '2026-01-01', spentUsd: 10 } }, settings: { ...emptyWallet().settings, rankMode: 'multiplier' } },
      { balances: 100, spendProfile: 5, bonusProgress: 7, settings: 300 });
    const remote = st({ balances: { ur: 5 }, spendProfile: { gas: 80 }, bonusProgress: {}, settings: { ...emptyWallet().settings, valuation: 'high' } },
      { balances: 200, spendProfile: 1, bonusProgress: 9, settings: 200 });
    const m = merge(local, remote);
    expect(m.wallet.balances).toEqual({ ur: 5 });           // remote newer
    expect(m.wallet.spendProfile).toEqual({ dining: 50 });  // local newer
    expect(m.wallet.bonusProgress).toEqual({});              // remote newer (deletion respected)
    expect(m.wallet.settings.rankMode).toBe('multiplier');   // local settings newer, whole object
    expect(m.wallet.settings.valuation).toBe('default');
    expect(m.ts).toMatchObject({ balances: 200, spendProfile: 5, bonusProgress: 9, settings: 300 });
  });
  it('tie (no times, e.g. first sign-in after upgrade): prefers non-empty, then remote', () => {
    const m = merge(st({ balances: { mr: 1 } }), st({ spendProfile: { gas: 3 } }));
    expect(m.wallet.balances).toEqual({ mr: 1 });
    expect(m.wallet.spendProfile).toEqual({ gas: 3 });
    const both = merge(st({ balances: { mr: 1 } }), st({ balances: { mr: 2 } }));
    expect(both.wallet.balances).toEqual({ mr: 2 });
    expect(both.ts).toEqual({});
  });
  it('fresh device (empty, untouched) adopts the account copy completely', () => {
    const remote = st({ cardIds: ['x'], openDates: { x: '2020-01-01' }, used: { 'x|b|2026': true }, balances: { mr: 9 }, settings: { ...emptyWallet().settings, leadDays: [3] } }, { cardIds: 5, balances: 5, settings: 5 });
    const m = merge(st({}), remote);
    expect(m.wallet).toEqual(remote.wallet);
  });
  it('is idempotent and commutative on union fields', () => {
    const a = st({ cardIds: ['a'], used: { k1: true } }, { cardIds: 1, used: 1 });
    const b = st({ cardIds: ['b'], used: { k2: true } }, { cardIds: 2, used: 2 });
    const ab = merge(a, b), ba = merge(b, a);
    expect(new Set(ab.wallet.cardIds)).toEqual(new Set(ba.wallet.cardIds));
    expect(ab.wallet.used).toEqual(ba.wallet.used);
    expect(merge(ab, ab).wallet).toEqual(ab.wallet);
  });
  it('always returns a valid wallet', () => {
    const m = merge(st({}), fromRemoteData({ cardIds: 'nope', openDates: { a: 'bad' }, balances: { x: -1 }, _ts: { cardIds: 'x' } }));
    expect(WalletSchema.safeParse(m.wallet).success).toBe(true);
  });
});

describe('stamps', () => {
  it('changedFields compares by value', () => {
    const a = w({ cardIds: ['a'] });
    expect(changedFields(a, { ...a, cardIds: ['a'] })).toEqual([]);
    expect(changedFields(a, { ...a, cardIds: ['a', 'b'], balances: { x: 1 } })).toEqual(['cardIds', 'balances']);
    expect(sameWallet(a, w({ cardIds: ['a'] }))).toBe(true);
  });
  it('touch stamps only changed fields, monotonic', () => {
    const a = w();
    const t = touch({ used: 500 }, a, { ...a, used: { k: true } }, 100);
    expect(t).toEqual({ used: 501 });
    expect(touch(t, a, a, 999)).toBe(t);
  });
  it('round-trips through the remote column format', () => {
    const s = st({ cardIds: ['a'] }, { cardIds: 42 });
    const back = fromRemoteData(JSON.parse(JSON.stringify(toRemoteData(s))));
    expect(back).toEqual(s);
    expect(parseTimes({ cardIds: -1, used: Infinity, balances: 3, junk: 4 })).toEqual({ balances: 3 });
    expect(parseTimes(null)).toEqual({});
  });
});

describe('merge: v5 fields', () => {
  it('usage is a union with the newer side winning per tick; subscriptions come from the newer side', () => {
    const local = st({ usage: { a: { date: '2026-01-01', valueUsd: 1 } }, subscriptions: { netflix: { monthlyUsd: 10 } } }, { usage: 5, subscriptions: 5 });
    const remote = st({ usage: { a: { date: '2026-01-02', valueUsd: 2 }, b: { date: '2026-02-01', valueUsd: 3 } }, subscriptions: { hulu: { monthlyUsd: 8 } } }, { usage: 9, subscriptions: 9 });
    const m = merge(local, remote);
    expect(m.wallet.usage.a.valueUsd).toBe(2); expect(Object.keys(m.wallet.usage).sort()).toEqual(['a', 'b']);
    expect(m.wallet.subscriptions).toEqual({ hulu: { monthlyUsd: 8 } });
    expect(m.ts.usage).toBe(9); expect(m.ts.subscriptions).toBe(9);
  });
  it('changed fields and stamps cover the new fields; old remote rows without them still load', () => {
    const a = w(), b = w({ subscriptions: { x: { monthlyUsd: 3 } } });
    expect(changedFields(a, b)).toEqual(['subscriptions']);
    expect(touch({}, a, b, 100)).toEqual({ subscriptions: 100 });
    const r = fromRemoteData({ v: 1, cardIds: ['a'], _ts: { cardIds: 3 } });
    expect(r.wallet.usage).toEqual({}); expect(r.ts).toEqual({ cardIds: 3 });
  });
});

describe('merge: favourite stores', () => {
  const fav = (id: string) => ({ id, merchantId: id, name: id, category: 'other', lat: 1, lng: 2, radiusM: 150 });
  it('takes the whole list from the newer side, so a removal on one device sticks', () => {
    const local = st({ favourites: [fav('a')] }, { favourites: 20 });
    const remote = st({ favourites: [fav('a'), fav('b')] }, { favourites: 10 });
    expect(merge(local, remote).wallet.favourites.map(f => f.id)).toEqual(['a']);
    expect(merge(local, { ...remote, ts: { favourites: 30 } }).wallet.favourites.map(f => f.id)).toEqual(['a', 'b']);
    expect(changedFields(w(), w({ favourites: [fav('a')] }))).toEqual(['favourites']);
  });
});
