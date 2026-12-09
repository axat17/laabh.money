// Pure helpers for "Stores near me": Overpass query building, OSM tag -> PerkPilot category, brand matching, distances.
import type { CategoryId, Merchant } from '../schema';

export const DEFAULT_RADIUS_M = 1500;
export const MAX_RADIUS_M = 5000;
export const MAX_RESULTS = 60;

/** Round a coordinate to 2 decimals (~1 km) before it ever leaves the device. */
export const roundCoord = (n: number) => Math.round(n * 100) / 100;

// Tag values we ask Overpass for (anything else is noise for "which card").
export const SHOP_VALUES = [
  'supermarket', 'grocery', 'convenience', 'greengrocer', 'butcher', 'seafood', 'deli', 'health_food', 'frozen_food', 'farm',
  'cheese', 'spices', 'bakery', 'pastry', 'chemist', 'pharmacy', 'wholesale', 'department_store', 'general', 'variety_store',
  'mall', 'electronics', 'hardware', 'doityourself', 'clothes', 'shoes', 'sports', 'books', 'gift', 'pet', 'beauty', 'cosmetics',
  'furniture', 'mobile_phone', 'alcohol', 'beverages', 'fuel', 'car_rental', 'travel_agency', 'ticket',
];
export const AMENITY_VALUES = [
  'fuel', 'charging_station', 'restaurant', 'fast_food', 'cafe', 'bar', 'pub', 'food_court', 'ice_cream', 'biergarten',
  'pharmacy', 'cinema', 'theatre', 'arts_centre', 'nightclub', 'car_rental',
];
export const TOURISM_VALUES = ['hotel', 'motel', 'hostel', 'guest_house'];

/** Overpass QL for named shops/amenities (nodes + ways) around a point. */
export function buildQuery(lat: number, lon: number, radiusM = DEFAULT_RADIUS_M, timeoutS = 20): string {
  const r = Math.round(Math.min(Math.max(radiusM, 100), MAX_RADIUS_M));
  const la = roundCoord(lat), lo = roundCoord(lon);
  const around = `(around:${r},${la},${lo})`;
  const re = (vals: string[]) => `"^(${vals.join('|')})$"`;
  return [
    `[out:json][timeout:${timeoutS}];`,
    '(',
    `  nw${around}["shop"~${re(SHOP_VALUES)}]["name"];`,
    `  nw${around}["amenity"~${re(AMENITY_VALUES)}]["name"];`,
    `  nw${around}["tourism"~${re(TOURISM_VALUES)}]["name"];`,
    ');',
    'out center tags 400;',
  ].join('\n');
}

export interface CategoryGuess { category: CategoryId; caveat?: string }
const GROCERY = new Set(['supermarket', 'grocery', 'greengrocer', 'butcher', 'seafood', 'deli', 'health_food', 'frozen_food', 'farm', 'cheese', 'spices']);
const DINING = new Set(['restaurant', 'fast_food', 'cafe', 'bar', 'pub', 'food_court', 'ice_cream', 'biergarten']);
const FUN = new Set(['cinema', 'theatre', 'arts_centre', 'nightclub']);

/** OSM tags -> the PerkPilot category a card most likely sees (with an honest caveat where it often differs). */
export function mapOsmToCategory(tags: Record<string, string | undefined>): CategoryGuess {
  const shop = tags.shop, amenity = tags.amenity, tourism = tags.tourism;
  if (amenity === 'fuel' || shop === 'fuel') return { category: 'gas' };
  if (amenity === 'charging_station') return { category: 'gas', caveat: 'EV charging counts as gas on some cards only.' };
  if (shop === 'convenience') return { category: 'groceries', caveat: 'Small corner stores often do not count as groceries.' };
  if (shop && GROCERY.has(shop)) return { category: 'groceries', caveat: shop === 'supermarket' || shop === 'grocery' ? undefined : 'Small specialty shops sometimes do not count as groceries.' };
  if (shop === 'bakery' || shop === 'pastry') return { category: 'dining', caveat: 'Bakeries usually count as restaurants, but not always.' };
  if (amenity && DINING.has(amenity)) return { category: 'dining' };
  if (amenity === 'pharmacy' || shop === 'chemist' || shop === 'pharmacy') return { category: 'drugstore' };
  if (shop === 'wholesale') return { category: 'wholesale-clubs' };
  if (amenity && FUN.has(amenity)) return { category: 'entertainment' };
  if (amenity === 'car_rental' || shop === 'car_rental' || shop === 'travel_agency') return { category: 'travel' };
  if (tourism && TOURISM_VALUES.includes(tourism)) return { category: 'hotels' };
  if (shop === 'ticket') return { category: 'entertainment' };
  return { category: 'other' };
}

/** "Trader Joe's" -> "trader joes", "Giant / Stop & Shop" -> "giant stop and shop". */
export function normName(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/['’`.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
function keysFor(m: Merchant): string[] {
  const raw = [m.name, ...m.aliases, ...m.name.split(/\s*\/\s*/)];
  return [...new Set(raw.map(normName).filter(k => k.length >= 2))];
}
/**
 * Best catalog match for an OSM place: exact name/alias match on brand or name first, then
 * "name starts with key" (e.g. "Costco Gasoline" -> "Costco Gas"/"Costco"). The longest key wins.
 * `hint` breaks ties toward a merchant in the same category as the OSM tags suggest.
 */
export function matchMerchant(name: string | undefined, brand: string | undefined, merchants: Merchant[], hint?: CategoryId): Merchant | undefined {
  const probes = [brand, name].filter((s): s is string => !!s).map(normName).filter(Boolean);
  if (!probes.length) return undefined;
  let best: { m: Merchant; score: number } | undefined;
  for (const m of merchants) {
    for (const k of keysFor(m)) {
      for (const p of probes) {
        let score = 0;
        if (p === k) score = 1000 + k.length;
        else if (k.length >= 3 && (p.startsWith(k + ' ') || k.startsWith(p + ' '))) score = Math.min(k.length, p.length);
        if (!score) continue;
        if (hint && m.category === hint) score += 0.5;
        if (!best || score > best.score) best = { m, score };
      }
    }
  }
  return best?.m;
}

/** Great-circle distance in metres. */
export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface NearbyStore {
  /** "node/123" or "way/456" */
  id: string;
  name: string;
  category: CategoryId;
  caveat?: string;
  distanceM: number;
  merchant?: Merchant;
  address?: string;
  lat: number;
  lon: number;
}
interface OsmElement { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }

function address(t: Record<string, string>): string | undefined {
  const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
  const s = [street, t['addr:city']].filter(Boolean).join(', ');
  return s || undefined;
}

/** Overpass JSON -> stores sorted by distance (deduped by name+category within 60 m), at most `limit`. */
export function parseOverpass(json: unknown, origin: { lat: number; lon: number }, merchants: Merchant[], limit = MAX_RESULTS): NearbyStore[] {
  const els = (json && typeof json === 'object' && Array.isArray((json as { elements?: unknown }).elements) ? (json as { elements: OsmElement[] }).elements : []);
  const out: NearbyStore[] = [];
  for (const el of els) {
    const t = el.tags ?? {};
    const name = t.name || t.brand;
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!name || typeof lat !== 'number' || typeof lon !== 'number') continue;
    const guess = mapOsmToCategory(t);
    let merchant = matchMerchant(t.name, t.brand, merchants, guess.category);
    let category = merchant?.category ?? guess.category;
    let caveat = merchant ? undefined : guess.caveat;
    // A brand's gas station is a gas station ("Kroger Fuel", "Sam's Club Gas") unless the catalog has a gas entry.
    if (guess.category === 'gas' && merchant && merchant.category !== 'gas') {
      const base = normName(merchant.name);
      merchant = merchants.find(m => m.category === 'gas' && normName(m.name).startsWith(base + ' '));
      category = 'gas';
      caveat = merchant ? undefined : guess.caveat;
    }
    out.push({ id: `${el.type}/${el.id}`, name, category, caveat, merchant, address: address(t), lat, lon, distanceM: Math.round(haversineM(origin.lat, origin.lon, lat, lon)) });
  }
  out.sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name));
  const kept: NearbyStore[] = [];
  for (const s of out) {
    if (kept.some(k => k.name === s.name && k.category === s.category && haversineM(k.lat, k.lon, s.lat, s.lon) < 60)) continue;
    kept.push(s);
    if (kept.length >= limit) break;
  }
  return kept;
}
