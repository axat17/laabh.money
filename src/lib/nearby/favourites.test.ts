import { fx } from '../../test/fixtures';
import type { ValuationCtx } from '../earn';
import { actions, emptyWallet, FavouriteSchema, MAX_FAVOURITES, migrate, mergeWallets, encodeWallet, type Favourite } from '../store';
import { buildAlertText, canAddFavourite, DEDUPE_MS, DEFAULT_QUIET, dedupeAllows, favouriteFromMerchant, favouriteFromStore, favouriteId, isFavourite, isQuietHour, merchantFor, round100m, shouldAlert } from './favourites';

const ctx: ValuationCtx = { currencies: fx.currencies };
const today = '2026-12-06';
const costco = fx.merchants.find(m => m.name === 'Costco')!;
const fav = (n: number): Favourite => ({ id: `s${n}`, merchantId: `S${n}`, name: `S${n}`, category: 'other', lat: 40 + n / 1000, lng: -74, radiusM: 150 });

describe('favourites: points and ids', () => {
  it('rounds to ~100 m and builds a stable id from store + place', () => {
    expect(round100m(40.71277)).toBe(40.713);
    const a = favouriteFromStore({ name: 'Costco Wholesale', category: 'wholesale-clubs', lat: 40.71277, lon: -74.00597, merchant: costco });
    expect(a).toMatchObject({ merchantId: 'Costco', name: 'Costco', lat: 40.713, lng: -74.006, radiusM: 150 });
    expect(a.id).toBe(favouriteId('Costco', 40.713, -74.006));
    expect(favouriteFromMerchant(costco, { lat: 40.71277, lng: -74.00597 }).id).toBe(a.id);
    expect(isFavourite([a], { name: 'x', lat: 40.7129, lon: -74.0059, merchant: costco })).toBe(true); // same ~100 m cell
    expect(isFavourite([a], { name: 'x', lat: 40.8, lon: -74.0, merchant: costco })).toBe(false);
  });
});

describe('favourites: wallet store', () => {
  it('adds, replaces by id, removes, and refuses a 16th', () => {
    let w = emptyWallet();
    for (let i = 0; i < MAX_FAVOURITES; i++) w = actions.addFavourite(w, fav(i));
    expect(w.favourites).toHaveLength(15);
    expect(canAddFavourite(w.favourites)).toBe(false);
    expect(actions.addFavourite(w, fav(99)).favourites).toHaveLength(15);
    expect(actions.addFavourite(w, { ...fav(3), name: 'Renamed' }).favourites.find(f => f.id === 's3')?.name).toBe('Renamed');
    expect(actions.removeFavourite(w, 's3').favourites).toHaveLength(14);
  });
  it('old wallets without the field load with none; bad entries are dropped, good ones kept', () => {
    expect(migrate({ v: 1, cardIds: ['a'] }).favourites).toEqual([]);
    const m = migrate({ favourites: [fav(1), { id: 'bad', lat: 999 }, fav(1), fav(2)] });
    expect(m.favourites.map(f => f.id)).toEqual(['s1', 's2']);
    expect(FavouriteSchema.parse({ ...fav(1), radiusM: undefined }).radiusM).toBe(150);
  });
  it('merging two wallets unions favourites (base first, capped at 15)', () => {
    const a = actions.addFavourite(emptyWallet(), fav(1));
    const b = actions.addFavourite(actions.addFavourite(emptyWallet(), fav(1)), fav(2));
    expect(mergeWallets(a, b).favourites.map(f => f.id)).toEqual(['s1', 's2']);
  });
  it('favourite places are never put in secret links', () => {
    const w = actions.addFavourite({ ...emptyWallet(), cardIds: ['amex-gold'] }, fav(1));
    expect(atob(encodeWallet(w).slice(2).replace(/-/g, '+').replace(/_/g, '/'))).not.toContain('favourites');
  });
});

describe('quiet hours', () => {
  it('default 9pm to 8am wraps midnight', () => {
    const q = DEFAULT_QUIET;
    expect([20, 21, 23, 0, 7].map(h => isQuietHour(h, q))).toEqual([false, true, true, true, true]);
    expect([8, 12, 20].map(h => isQuietHour(h, q))).toEqual([false, false, false]);
  });
  it('same-day window, disabled, and start == end', () => {
    expect([12, 13, 14].map(h => isQuietHour(h, { enabled: true, startHour: 13, endHour: 14 }))).toEqual([false, true, false]);
    expect(isQuietHour(23, { ...DEFAULT_QUIET, enabled: false })).toBe(false);
    expect(isQuietHour(5, { enabled: true, startHour: 5, endHour: 5 })).toBe(false);
  });
});

describe('4-hour de-dup', () => {
  const t = new Date(2026, 11, 6, 12, 0, 0).getTime();
  it('allows the first alert, blocks inside 4 hours, allows at 4 hours', () => {
    expect(dedupeAllows(undefined, t)).toBe(true);
    expect(dedupeAllows(t - DEDUPE_MS + 1, t)).toBe(false);
    expect(dedupeAllows(t - DEDUPE_MS, t)).toBe(true);
    expect(dedupeAllows(t + 1000, t)).toBe(true); // clock moved back: never stay blocked
  });
  it('shouldAlert combines both rules', () => {
    const noon = new Date(2026, 11, 6, 12), late = new Date(2026, 11, 6, 22);
    expect(shouldAlert(noon, undefined, DEFAULT_QUIET)).toBe(true);
    expect(shouldAlert(late, undefined, DEFAULT_QUIET)).toBe(false);
    expect(shouldAlert(late, undefined, { ...DEFAULT_QUIET, enabled: false })).toBe(true);
    expect(shouldAlert(noon, noon.getTime() - 3600_000, DEFAULT_QUIET)).toBe(false);
  });
});

describe('alert text (best card per store)', () => {
  const f = favouriteFromMerchant(costco, { lat: 40.7, lng: -74 });
  it('names the store and the best owned card for it', () => {
    const owned = ['amex-gold', 'chase-sapphire-preferred', 'citi-double-cash'].map(id => fx.cards.find(c => c.id === id)!);
    const t = buildAlertText(f, owned, fx.merchants, today, ctx);
    expect(t.title).toBe('You’re at Costco');
    expect(t.body).toMatch(/^Use your .+: \$[\d.]+ back per \$100\.$/);
    expect(t.route).toBe('#/which-card/store/Costco');
    // Costco ranks a Visa first (in-warehouse) so the named card changes with the wallet
    const visaOnly = buildAlertText(f, owned.filter(c => c.network === 'visa'), fx.merchants, today, ctx);
    expect(visaOnly.body).toMatch(/^Use your /);
  });
  it('no cards: generic body; unknown merchant still works', () => {
    expect(buildAlertText(f, [], fx.merchants, today, ctx).body).toMatch(/Open PerkPilot/);
    const odd = { ...f, merchantId: 'Zzz Corner', name: 'Zzz Corner', category: 'groceries' };
    expect(buildAlertText(odd, [fx.cards[0]], fx.merchants, today, ctx).route).toBe('#/which-card/store/Zzz%20Corner');
  });
  it('merchant matching: exact name, then alias', () => {
    expect(merchantFor(f, fx.merchants)?.name).toBe('Costco');
    expect(merchantFor({ ...f, merchantId: 'Costco Wholesale' }, fx.merchants)?.name).toBe('Costco');
    expect(merchantFor({ ...f, merchantId: 'Nonexistent Shop 9' }, fx.merchants)).toBeUndefined();
  });
});
