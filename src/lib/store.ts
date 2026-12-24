// Wallet state: persistence (localStorage 'perkpilot.v1'; read once from the pre-rename key 'laabh.v1'), migration, share links, export/import.
// The full state shape (incl. balances, bonusProgress, spendProfile) is defined here; tools features only read/write it via actions.
import { z } from 'zod';
import { isValidYMD } from './dates';
import { DebtSchema, MAX_DEBTS, type Debt } from './debt/types';

export const STORAGE_KEY = 'perkpilot.v1';
/** Key used before the Laabh → PerkPilot rename. Read once, copied to STORAGE_KEY, then removed. */
export const LEGACY_STORAGE_KEY = 'laabh.v1';
const LEGACY_PREFIX = 'laabh.', PREFIX = 'perkpilot.';

/**
 * Moves every pre-rename "laabh.*" key (theme, tool choices, sync bookkeeping…) to "perkpilot.*".
 * Never overwrites a newer value; old keys are removed afterwards. Safe to call on every start.
 */
export function migrateLegacyKeys(storage: (KV & { length: number; key(i: number): string | null }) | null): number {
  if (!storage) return 0;
  let moved = 0;
  try {
    const old: string[] = [];
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k?.startsWith(LEGACY_PREFIX)) old.push(k); }
    for (const k of old) {
      const nk = PREFIX + k.slice(LEGACY_PREFIX.length);
      const v = storage.getItem(k);
      if (v != null && storage.getItem(nk) == null) { storage.setItem(nk, v); moved++; }
      storage.removeItem(k);
    }
  } catch { /* storage blocked or full: keep the old keys, loadWallet still reads the legacy wallet */ }
  return moved;
}
export const STATE_VERSION = 1;

const Ymd = z.string().refine(isValidYMD, 'bad date');
const Settings = z.object({
  valuation: z.enum(['low', 'default', 'high']).default('default'),   // which cpp column of currencies.json to use
  cppOverrides: z.record(z.string(), z.number().positive()).default({}), // currencyId -> cents per point (user override)
  rankMode: z.enum(['value', 'multiplier']).default('value'),
  leadDays: z.array(z.number().int().min(0).max(60)).default([7, 1]),     // .ics alarm lead times
  creditUsagePct: z.number().min(0).max(100).default(70),                 // for planner: % of credits realistically used
  bannerDismissed: z.boolean().default(false),
  /** Day (YYYY-MM-DD) the Home "Today" panel was dismissed; it comes back the next day. Not sent in secret links. */
  todayDismissed: Ymd.optional(),
  /** Which flat card the "Is my card worth it?" page compares with: 2% or 1.5% back on everything. */
  baselinePct: z.union([z.literal(2), z.literal(1.5)]).default(2),
  /** "Show real card pictures": when off, no picture is ever requested from the card issuers. */
  showPictures: z.boolean().default(true), // no longer used; kept so older backups still load
});
const BonusProgress = z.object({ startDate: Ymd, spentUsd: z.number().nonnegative().default(0) });
/** One tick of "I used it": the day it happened and how much it was worth. Key = the same `${cardId}|${benefitId}|${periodKey}` as `used`. */
export const UsageEntry = z.object({ date: Ymd, valueUsd: z.number().nonnegative() });
export type UsageEntry = z.infer<typeof UsageEntry>;
/** A subscription the person pays for (id from src/data/subscriptions.json) and what they pay per month. */
export const SubscriptionEntry = z.object({ monthlyUsd: z.number().nonnegative() });

/**
 * A favourite store (Near me v2): the place the person chose, rounded to ~100 m, with a 150 m alert radius.
 * Stays on the device unless the person signs in and syncs. `id` = merchant name + the rounded point.
 */
export const MAX_FAVOURITES = 15;
export const FavouriteSchema = z.object({
  id: z.string().min(1).max(200),
  merchantId: z.string().min(1).max(200),   // the catalog merchant name (or the OSM name when we have no catalog match)
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(60),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusM: z.number().min(50).max(1000).default(150),
});
export type Favourite = z.infer<typeof FavouriteSchema>;

export const WalletSchema = z.object({
  v: z.literal(STATE_VERSION).default(STATE_VERSION),
  cardIds: z.array(z.string()).default([]),
  openDates: z.record(z.string(), Ymd).default({}),            // cardId -> card open date (anniversary)
  used: z.record(z.string(), z.literal(true)).default({}),     // `${cardId}|${benefitId}|${periodKey}` -> true
  balances: z.record(z.string(), z.number().nonnegative()).default({}), // currencyId -> points/miles
  bonusProgress: z.record(z.string(), BonusProgress).default({}),       // cardId -> sign-up bonus tracking
  spendProfile: z.record(z.string(), z.number().nonnegative()).default({}), // categoryId -> monthly USD
  // Added in v5 (additive: old wallets and backups load with these empty; STATE_VERSION stays 1 so older apps can still read new backups).
  usage: z.record(z.string(), UsageEntry).default({}),                    // used key -> { date, valueUsd }
  subscriptions: z.record(z.string(), SubscriptionEntry).default({}),     // subscriptionId -> what they pay a month
  // Added in v7 (additive again): favourite stores for geofence alerts. Never put in secret links.
  favourites: z.array(FavouriteSchema).max(MAX_FAVOURITES).default([]),
  // Added in v9 (additive, optional, no STATE_VERSION bump): debts typed by the person. Stay on this device: never synced, never in secret links, backup file only if they tick "Include my debts".
  debts: z.array(DebtSchema).max(MAX_DEBTS).optional(),
  settings: Settings.default(Settings.parse({})),
});
export type WalletState = z.infer<typeof WalletSchema>;
export type WalletSettings = z.infer<typeof Settings>;
export const emptyWallet = (): WalletState => WalletSchema.parse({});

const FIELD_DEFAULTS = emptyWallet();
const nn = z.number().nonnegative();
const RECORD_VALUES: Record<string, z.ZodType> = { openDates: Ymd, used: z.literal(true), balances: nn, bonusProgress: BonusProgress, spendProfile: nn, usage: UsageEntry, subscriptions: SubscriptionEntry };
/** Lenient parse: keeps every valid field, resets invalid ones. Never throws. Handles legacy/unknown versions. */
export function migrate(raw: unknown): WalletState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyWallet();
  const o = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(WalletSchema.shape) as (keyof WalletState)[]) {
    if (key === 'v') continue;
    const field = WalletSchema.shape[key] as z.ZodType;
    let r = field.safeParse(o[key]);
    if (!r.success && key === 'settings' && o.settings && typeof o.settings === 'object') {
      const s: Record<string, unknown> = {};
      for (const k of Object.keys(Settings.shape) as (keyof WalletSettings)[]) {
        const rr = (Settings.shape[k] as z.ZodType).safeParse((o.settings as Record<string, unknown>)[k]);
        if (rr.success) s[k] = rr.data;
      }
      r = Settings.safeParse(s);
    }
    if (!r.success && key === 'favourites' && Array.isArray(o.favourites)) {
      const ok = o.favourites.map(f => FavouriteSchema.safeParse(f)).flatMap(x => (x.success ? [x.data] : []));
      r = field.safeParse(ok.filter((f, i) => ok.findIndex(g => g.id === f.id) === i).slice(0, MAX_FAVOURITES));
    }
    if (!r.success && key === 'debts' && Array.isArray(o.debts)) {
      const ok = o.debts.map(d => DebtSchema.safeParse(d)).flatMap(x => (x.success ? [x.data] : []));
      r = field.safeParse(ok.filter((d, i) => ok.findIndex(e => e.id === d.id) === i).slice(0, MAX_DEBTS));
    }
    const vs = RECORD_VALUES[key as string];
    if (!r.success && vs && o[key] && typeof o[key] === 'object' && !Array.isArray(o[key])) {
      const rec: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(o[key] as object)) { const rr = vs.safeParse(v); if (rr.success) rec[k] = rr.data; }
      r = field.safeParse(rec);
    }
    out[key] = r.success ? r.data : FIELD_DEFAULTS[key];
  }
  if (out.debts === undefined) delete out.debts;
  const cardIds = [...new Set((out.cardIds as string[]))];
  return WalletSchema.parse({ ...out, cardIds, v: STATE_VERSION });
}

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function loadWallet(storage: KV | null): { wallet: WalletState; corrupt: boolean } {
  if (!storage) return { wallet: emptyWallet(), corrupt: false };
  let text: string | null = null;
  try {
    text = storage.getItem(STORAGE_KEY);
    if (text == null) {
      text = storage.getItem(LEGACY_STORAGE_KEY);
      if (text != null) { try { storage.setItem(STORAGE_KEY, text); storage.removeItem(LEGACY_STORAGE_KEY); } catch { /* keep reading the old key */ } }
    }
  } catch { return { wallet: emptyWallet(), corrupt: false }; }
  if (text == null) return { wallet: emptyWallet(), corrupt: false };
  try { return { wallet: migrate(JSON.parse(text)), corrupt: false }; }
  catch {
    try { storage.setItem(STORAGE_KEY + '.corrupt', text); } catch { /* ignore */ }
    return { wallet: emptyWallet(), corrupt: true };
  }
}
export function saveWallet(storage: KV | null, w: WalletState): boolean {
  if (!storage) return false;
  try { storage.setItem(STORAGE_KEY, JSON.stringify(w)); return true; } catch { return false; }
}

// ---------- share link ?w= ----------
const toB64Url = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = ''; bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
};
const MAX_SHARE_LEN = 20000;

/** Compact payload: drops empty/default fields. Format: "1." + base64url(JSON). */
export function encodeWallet(w: WalletState): string {
  const d = emptyWallet();
  const o: Record<string, unknown> = { v: 1 };
  for (const k of ['cardIds', 'openDates', 'used', 'balances', 'bonusProgress', 'spendProfile', 'usage', 'subscriptions'] as const) {
    if (JSON.stringify(w[k]) !== JSON.stringify(d[k])) o[k] = w[k];
  }
  const s: Record<string, unknown> = {};
  for (const k of Object.keys(w.settings) as (keyof WalletSettings)[]) {
    if (k === 'bannerDismissed' || k === 'todayDismissed') continue;
    if (JSON.stringify(w.settings[k]) !== JSON.stringify(d.settings[k])) s[k] = w.settings[k];
  }
  if (Object.keys(s).length) o.settings = s;
  return '1.' + toB64Url(JSON.stringify(o));
}
/** Returns null for malformed input. Never throws. */
export function decodeWallet(code: string): WalletState | null {
  try {
    if (!code || code.length > MAX_SHARE_LEN || !code.startsWith('1.')) return null;
    const parsed = JSON.parse(fromB64Url(code.slice(2)));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const { debts: _d, ...rest } = parsed as Record<string, unknown>; // a secret link never carries debts
    return migrate(rest);
  } catch { return null; }
}
/**
 * "Secret link". The cards ride in the URL fragment (after #), which browsers never send to the web server,
 * so they cannot end up in server logs: https://perkpilot.app/#/load?w=1.xxxx
 */
export function shareUrl(w: WalletState, loc: { origin: string; pathname: string }): string {
  return `${loc.origin}${loc.pathname}#/load?w=${encodeWallet(w)}`;
}
export function readShareParam(search: string): string | null {
  const v = new URLSearchParams(search).get('w');
  return v || null;
}
/** Finds a secret-link code: new links carry it in the fragment (#/load?w=…), old links in the query (?w=…#/…). */
export function readShareCode(loc: { search: string; hash: string }): { code: string; legacy: boolean } | null {
  const q = loc.hash.indexOf('?');
  const inHash = q >= 0 ? readShareParam(loc.hash.slice(q)) : null;
  if (inHash) return { code: inHash, legacy: false };
  const old = readShareParam(loc.search);
  return old ? { code: old, legacy: true } : null;
}
/** The same address without the secret-link code (query and fragment), for history.replaceState. */
export function withoutShareCode(href: string): string {
  const u = new URL(href);
  u.searchParams.delete('w');
  let hash = u.hash;
  const q = hash.indexOf('?');
  if (q >= 0) {
    const p = new URLSearchParams(hash.slice(q + 1)); p.delete('w');
    const route = hash.slice(0, q) === '#/load' ? '#/' : hash.slice(0, q);
    hash = route + (p.toString() ? `?${p}` : '');
  } else if (hash === '#/load') hash = '#/';
  return `${u.origin}${u.pathname}${u.search}${hash}`;
}

// ---------- export / import ----------
/** Backup file. Debts are left out unless `includeDebts` is true (the "Include my debts" box on the backup page). */
export const exportJson = (w: WalletState, opts: { includeDebts?: boolean } = {}) => {
  const { debts, ...rest } = w;
  return JSON.stringify({ app: 'perkpilot', ...rest, ...(opts.includeDebts && debts?.length ? { debts } : {}) }, null, 2);
};
/** Strict import: must be valid JSON and a valid wallet; unknown fields ignored. */
export function importJson(text: string): { ok: true; wallet: WalletState } | { ok: false; error: string } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'That file is not valid JSON.' }; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'That file is not a PerkPilot wallet export.' };
  const { app: _app, ...rest } = raw as Record<string, unknown>;
  const r = WalletSchema.safeParse(rest);
  if (!r.success) return { ok: false, error: 'Wallet file is invalid: ' + r.error.issues.slice(0, 2).map(i => `${i.path.join('.')} ${i.message}`).join('; ') };
  return { ok: true, wallet: r.data };
}

/** Debts: union by id, base wins. Returns {} when neither side has any. */
function mergeDebts(a?: Debt[], b?: Debt[]): { debts?: Debt[] } {
  const all = [...(a ?? []), ...(b ?? []).filter(d => !(a ?? []).some(x => x.id === d.id))].slice(0, MAX_DEBTS);
  return all.length ? { debts: all } : {};
}

/** Merge `incoming` into `base`: union of cards/marks; base wins on conflicting values. */
export function mergeWallets(base: WalletState, incoming: WalletState): WalletState {
  return WalletSchema.parse({
    v: 1,
    cardIds: [...new Set([...base.cardIds, ...incoming.cardIds])],
    openDates: { ...incoming.openDates, ...base.openDates },
    used: { ...incoming.used, ...base.used },
    balances: { ...incoming.balances, ...base.balances },
    bonusProgress: { ...incoming.bonusProgress, ...base.bonusProgress },
    spendProfile: { ...incoming.spendProfile, ...base.spendProfile },
    usage: { ...incoming.usage, ...base.usage },
    subscriptions: { ...incoming.subscriptions, ...base.subscriptions },
    ...mergeDebts(base.debts, incoming.debts),
    favourites: [...base.favourites, ...incoming.favourites.filter(f => !base.favourites.some(b => b.id === f.id))].slice(0, MAX_FAVOURITES),
    settings: { ...incoming.settings, ...base.settings, cppOverrides: { ...incoming.settings.cppOverrides, ...base.settings.cppOverrides } },
  });
}

// ---------- reducer-style pure updates (used by the store) ----------
export const actions = {
  addCard: (w: WalletState, id: string): WalletState => w.cardIds.includes(id) ? w : { ...w, cardIds: [...w.cardIds, id] },
  removeCard: (w: WalletState, id: string): WalletState => {
    const rm = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== id));
    return {
      ...w, cardIds: w.cardIds.filter(c => c !== id), openDates: rm(w.openDates), bonusProgress: rm(w.bonusProgress),
      used: Object.fromEntries(Object.entries(w.used).filter(([k]) => !k.startsWith(id + '|'))) as WalletState['used'],
      usage: Object.fromEntries(Object.entries(w.usage).filter(([k]) => !k.startsWith(id + '|'))),
    };
  },
  setOpenDate: (w: WalletState, id: string, date: string | null): WalletState => {
    const openDates = { ...w.openDates };
    if (date && isValidYMD(date)) openDates[id] = date; else delete openDates[id];
    return { ...w, openDates };
  },
  toggleUsed: (w: WalletState, key: string): WalletState => {
    const used = { ...w.used };
    const usage = { ...w.usage };
    if (used[key]) { delete used[key]; delete usage[key]; } else used[key] = true;
    return { ...w, used, usage };
  },
  /** "I used it": ticks the credit AND remembers the day and the dollar value. Ticking again (undo) removes both. */
  toggleUsedWith: (w: WalletState, key: string, entry: { date: string; valueUsd: number }): WalletState => {
    const used = { ...w.used }, usage = { ...w.usage };
    if (used[key]) { delete used[key]; delete usage[key]; }
    else { used[key] = true; if (isValidYMD(entry.date) && entry.valueUsd >= 0) usage[key] = { date: entry.date, valueUsd: entry.valueUsd }; }
    return { ...w, used, usage };
  },
  setSubscription: (w: WalletState, id: string, monthlyUsd: number | null): WalletState => {
    const subscriptions = { ...w.subscriptions };
    if (monthlyUsd == null || !(monthlyUsd >= 0)) delete subscriptions[id]; else subscriptions[id] = { monthlyUsd };
    return { ...w, subscriptions };
  },
  setBalance: (w: WalletState, currencyId: string, amount: number | null): WalletState => {
    const balances = { ...w.balances };
    if (amount == null || !(amount >= 0)) delete balances[currencyId]; else balances[currencyId] = amount;
    return { ...w, balances };
  },
  setBonus: (w: WalletState, cardId: string, p: { startDate: string; spentUsd?: number } | null): WalletState => {
    const bonusProgress = { ...w.bonusProgress };
    if (!p || !isValidYMD(p.startDate)) delete bonusProgress[cardId]; else bonusProgress[cardId] = { startDate: p.startDate, spentUsd: p.spentUsd ?? 0 };
    return { ...w, bonusProgress };
  },
  /** Adds (or replaces, same id) a favourite store. Refuses a 16th. */
  addFavourite: (w: WalletState, f: Favourite): WalletState => {
    const rest = w.favourites.filter(x => x.id !== f.id);
    if (rest.length >= MAX_FAVOURITES) return w;
    return { ...w, favourites: [...rest, FavouriteSchema.parse(f)] };
  },
  removeFavourite: (w: WalletState, id: string): WalletState => ({ ...w, favourites: w.favourites.filter(f => f.id !== id) }),
  /** Adds a debt, or replaces the one with the same id. Refuses past MAX_DEBTS. */
  upsertDebt: (w: WalletState, d: Debt): WalletState => {
    const cur = w.debts ?? [];
    const i = cur.findIndex(x => x.id === d.id);
    const debt = DebtSchema.parse(d);
    if (i < 0 && cur.length >= MAX_DEBTS) return w;
    return { ...w, debts: i < 0 ? [...cur, debt] : cur.map((x, j) => (j === i ? debt : x)) };
  },
  removeDebt: (w: WalletState, id: string): WalletState => {
    const debts = (w.debts ?? []).filter(d => d.id !== id);
    if (debts.length === (w.debts ?? []).length) return w;
    const { debts: _old, ...rest } = w;
    return debts.length ? { ...rest, debts } : (rest as WalletState);
  },
  setSpend: (w: WalletState, profile: Record<string, number>): WalletState => ({ ...w, spendProfile: profile }),
  setSettings: (w: WalletState, patch: Partial<WalletSettings>): WalletState => ({ ...w, settings: Settings.parse({ ...w.settings, ...patch }) }),
};

// ---------- observable store ----------
export interface StoreMeta { persisted: boolean | null; corrupt: boolean; saveFailed: boolean }
export function createWalletStore(storage: KV | null) {
  const loaded = loadWallet(storage);
  let state = loaded.wallet;
  let meta: StoreMeta = { persisted: null, corrupt: loaded.corrupt, saveFailed: false };
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(l => l());
  const commit = (next: WalletState) => {
    if (next === state) return;
    state = next;
    const ok = saveWallet(storage, state);
    if (!ok && storage) meta = { ...meta, saveFailed: true };
    emit();
  };
  return {
    getState: () => state,
    getMeta: () => meta,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
    update: (fn: (w: WalletState) => WalletState) => commit(fn(state)),
    replace: (w: WalletState) => commit(WalletSchema.parse(w)),
    merge: (w: WalletState) => commit(mergeWallets(state, w)),
    clear: () => { try { storage?.removeItem(STORAGE_KEY); storage?.removeItem(STORAGE_KEY + '.corrupt'); } catch { /* ignore */ } state = emptyWallet(); meta = { ...meta, corrupt: false }; emit(); },
    setPersisted: (p: boolean) => { meta = { ...meta, persisted: p }; emit(); },
  };
}
export type WalletStore = ReturnType<typeof createWalletStore>;
