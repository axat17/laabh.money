// Favourite stores (Near me v2): pure helpers. Nothing here touches the network, location or storage.
import type { Card, Merchant } from '../schema';
import type { Favourite } from '../store';
import { MAX_FAVOURITES } from '../store';
import { money100, per100, rankForStore, shortName } from '../plain';
import type { YMD } from '../dates';
import type { ValuationCtx } from '../earn';
import { matchMerchant, normName, type NearbyStore } from './osm';

export { MAX_FAVOURITES };
export const FAVOURITE_RADIUS_M = 150;

/** ~100 m: 3 decimals of latitude/longitude. The exact spot is never kept. */
export const round100m = (n: number) => Math.round(n * 1000) / 1000;

export const favouriteId = (merchantId: string, lat: number, lng: number) => `${normName(merchantId)}|${round100m(lat)},${round100m(lng)}`;

/** Build a favourite from a Near me pin (store point rounded to ~100 m). */
export function favouriteFromStore(s: Pick<NearbyStore, 'name' | 'category' | 'lat' | 'lon' | 'merchant'>): Favourite {
  const merchantId = s.merchant?.name ?? s.name;
  const lat = round100m(s.lat), lng = round100m(s.lon);
  return { id: favouriteId(merchantId, lat, lng), merchantId, name: s.merchant?.name ?? s.name, category: s.category, lat, lng, radiusM: FAVOURITE_RADIUS_M };
}
/** Build a favourite from a catalog store plus a point ("use where I am now"). */
export function favouriteFromMerchant(m: Merchant, at: { lat: number; lng: number }): Favourite {
  const lat = round100m(at.lat), lng = round100m(at.lng);
  return { id: favouriteId(m.name, lat, lng), merchantId: m.name, name: m.name, category: m.category, lat, lng, radiusM: FAVOURITE_RADIUS_M };
}
/** Is this pin already a favourite (same catalog store within ~150 m)? */
export function isFavourite(list: Favourite[], s: Pick<NearbyStore, 'name' | 'lat' | 'lon' | 'merchant'>): boolean {
  const id = favouriteFromStore({ ...s, category: 'other' }).id;
  return list.some(f => f.id === id);
}
export const canAddFavourite = (list: Favourite[]) => list.length < MAX_FAVOURITES;

// ---------- the alert text, computed from the wallet ----------
export interface AlertText { title: string; body: string; route: string }
const FALLBACK = (f: Favourite) => ({ name: f.merchantId, category: f.category, aliases: [], overrides: [] }) as unknown as Merchant;

/** Resolve a favourite back to a catalog merchant (exact name first, then alias matching). */
export function merchantFor(f: Favourite, merchants: Merchant[]): Merchant | undefined {
  return merchants.find(m => m.name === f.merchantId) ?? matchMerchant(f.merchantId, undefined, merchants);
}

/** "You're at Costco. Use your Sapphire Preferred: $4 back per $100." Best card for that store from the wallet's cards; generic text with no cards. */
export function buildAlertText(f: Favourite, owned: Card[], merchants: Merchant[], today: YMD, ctx: ValuationCtx): AlertText {
  const m = merchantFor(f, merchants) ?? FALLBACK(f);
  const route = `#/which-card/store/${encodeURIComponent(m.name)}`;
  const best = owned.length ? rankForStore(owned, m, today, ctx)[0] : undefined;
  if (!best) return { title: `You’re at ${f.name}`, body: 'Open PerkPilot to see which card to use here.', route };
  return { title: `You’re at ${f.name}`, body: `Use your ${shortName(best.card)}: ${money100(per100(best))} back per $100.`, route };
}

// ---------- quiet hours + 4-hour de-dup (mirrored natively in Kotlin/Swift: keep the three in step) ----------
export interface QuietHours { enabled: boolean; startHour: number; endHour: number }
export const DEFAULT_QUIET: QuietHours = { enabled: true, startHour: 21, endHour: 8 };
export const DEDUPE_MS = 4 * 60 * 60 * 1000;

/** True when `hour` (0-23, local) falls inside quiet hours. A window that crosses midnight (21 to 8) is handled; start == end means never quiet. */
export function isQuietHour(hour: number, q: QuietHours): boolean {
  if (!q.enabled || q.startHour === q.endHour) return false;
  return q.startHour < q.endHour ? hour >= q.startHour && hour < q.endHour : hour >= q.startHour || hour < q.endHour;
}
/** At most one alert per store per 4 hours. */
export const dedupeAllows = (lastFiredMs: number | undefined, nowMs: number) => lastFiredMs == null || nowMs - lastFiredMs >= DEDUPE_MS || nowMs < lastFiredMs;
export function shouldAlert(now: Date, lastFiredMs: number | undefined, q: QuietHours): boolean {
  return !isQuietHour(now.getHours(), q) && dedupeAllows(lastFiredMs, now.getTime());
}
