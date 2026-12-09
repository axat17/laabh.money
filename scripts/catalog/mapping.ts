// OSM tag (as used by name-suggestion-index "brands/<key>/<value>" trees) -> PerkPilot category.
// Keep this table in sync with docs/store-catalog.md.
import type { CategoryId } from '../../src/lib/schema';

export interface TagMapping {
  category: CategoryId;
  /** Higher wins when one brand appears under several OSM tags (e.g. a supermarket that also sells fuel). */
  priority: number;
  /** 'main' = loaded with the app (merchants.json); 'more' = long tail (merchants-more.json). */
  tier: 'main' | 'more';
  note?: string;
}

export const NOTES = {
  convenience: "Convenience stores usually don't count as groceries. If it also sells gas, the pump usually codes as gas.",
  convenienceFuel: 'Gas pumps code as gas; in-store purchases may code as a convenience store, not groceries.',
  supermarketFuel: "Its gas stations usually code as gas, not groceries.",
  specialtyFood: "Specialty food shops may not count as groceries on cards that only count supermarkets.",
  bakery: 'Bakeries can code as groceries or dining depending on the card.',
  deli: 'Delis can code as groceries or dining depending on the card.',
  variety: 'Discount and dollar stores usually code as general retail, not groceries.',
  department: "Department stores and superstores usually code as general retail, not groceries.",
  wholesale: "Warehouse clubs usually don't count as groceries; some cards have a separate warehouse-club category.",
  alcohol: "Liquor stores usually code as their own category, not groceries.",
  ev: 'Counts as gas only on cards that include EV charging.',
  telecom: 'Paying the monthly bill usually counts as telecom/utilities; buying a phone in the store may code as electronics.',
  storePharmacy: 'A pharmacy inside a store usually codes as that store, not as a drugstore.',
  regional: 'Usually counts as a grocery store, but some smaller shops may not.',
} as const;

const G = (priority: number, note?: string, tier: TagMapping['tier'] = 'main'): TagMapping => ({ category: 'groceries', priority, tier, note });
const D = (note?: string, tier: TagMapping['tier'] = 'main'): TagMapping => ({ category: 'dining', priority: 60, tier, note });
const O = (tier: TagMapping['tier'] = 'more', note?: string, priority = 20): TagMapping => ({ category: 'other', priority, tier, note });

/** Explicit mappings. Key is "<osmKey>/<osmValue>". */
export const TAG_MAP: Record<string, TagMapping> = {
  // groceries
  'shop/supermarket': G(100),
  'shop/greengrocer': G(70, NOTES.specialtyFood),
  'shop/butcher': G(70, NOTES.specialtyFood),
  'shop/seafood': G(70, NOTES.specialtyFood),
  'shop/cheese': G(70, NOTES.specialtyFood),
  'shop/health_food': G(70, NOTES.specialtyFood),
  'shop/frozen_food': G(70, NOTES.specialtyFood),
  'shop/spices': G(70, NOTES.specialtyFood),
  'shop/food': G(70, NOTES.specialtyFood),
  'shop/bakery': G(65, NOTES.bakery),
  'shop/deli': G(65, NOTES.deli),
  // convenience: deliberately NOT groceries (see note); fuel wins when the brand also sells gas
  'shop/convenience': O('main', NOTES.convenience, 50),
  // wholesale
  'shop/wholesale': { category: 'wholesale-clubs', priority: 100, tier: 'main', note: NOTES.wholesale },
  // gas
  'amenity/fuel': { category: 'gas', priority: 80, tier: 'main' },
  'amenity/charging_station': { category: 'gas', priority: 30, tier: 'more', note: NOTES.ev },
  // dining
  'amenity/restaurant': D(),
  'amenity/fast_food': D(),
  'amenity/cafe': D(),
  'amenity/bar': D(),
  'amenity/pub': D(),
  'amenity/biergarten': D(),
  'amenity/ice_cream': D(),
  'amenity/food_court': D(),
  'shop/coffee': D(),
  'shop/tea': D(),
  'shop/pastry': D(),
  // drugstore
  'amenity/pharmacy': { category: 'drugstore', priority: 90, tier: 'main' },
  'shop/chemist': { category: 'drugstore', priority: 90, tier: 'main' },
  // travel / hotels / transit
  'amenity/car_rental': { category: 'travel', priority: 70, tier: 'main' },
  'shop/travel_agency': { category: 'travel', priority: 70, tier: 'more' },
  'tourism/hotel': { category: 'hotels', priority: 70, tier: 'main' },
  'tourism/motel': { category: 'hotels', priority: 70, tier: 'main' },
  'tourism/hostel': { category: 'hotels', priority: 70, tier: 'more' },
  'tourism/caravan_site': { category: 'travel', priority: 40, tier: 'more' },
  'amenity/taxi': { category: 'transit', priority: 60, tier: 'main' },
  'amenity/parking': { category: 'transit', priority: 40, tier: 'more' },
  'amenity/ferry_terminal': { category: 'transit', priority: 40, tier: 'more' },
  // entertainment
  'amenity/cinema': { category: 'entertainment', priority: 70, tier: 'main' },
  'amenity/theatre': { category: 'entertainment', priority: 70, tier: 'main' },
  'amenity/arts_centre': { category: 'entertainment', priority: 40, tier: 'more' },
  'tourism/theme_park': { category: 'entertainment', priority: 70, tier: 'main' },
  'tourism/zoo': { category: 'entertainment', priority: 40, tier: 'more' },
  'tourism/aquarium': { category: 'entertainment', priority: 40, tier: 'more' },
  'leisure/bowling_alley': { category: 'entertainment', priority: 40, tier: 'more' },
  'leisure/amusement_arcade': { category: 'entertainment', priority: 40, tier: 'more' },
  'leisure/escape_game': { category: 'entertainment', priority: 40, tier: 'more' },
  'leisure/trampoline_park': { category: 'entertainment', priority: 40, tier: 'more' },
  'leisure/indoor_play': { category: 'entertainment', priority: 40, tier: 'more' },
  'leisure/water_park': { category: 'entertainment', priority: 40, tier: 'more' },
  'leisure/miniature_golf': { category: 'entertainment', priority: 40, tier: 'more' },
  // utilities (telecom stores)
  'shop/telecommunication': { category: 'utilities', priority: 50, tier: 'main', note: NOTES.telecom },
  'shop/mobile_phone': { category: 'utilities', priority: 50, tier: 'main', note: NOTES.telecom },
  // general retail people often look up -> main tier
  'shop/department_store': O('main', NOTES.department, 45),
  'shop/variety_store': O('main', NOTES.variety, 45),
  'shop/doityourself': O('main', undefined, 40),
  'shop/hardware': O('main', undefined, 40),
  'shop/electronics': O('main', undefined, 40),
  'shop/books': O('main', undefined, 35),
  'shop/pet': O('main', undefined, 35),
  'shop/sports': O('main', undefined, 35),
  'shop/furniture': O('main', undefined, 35),
  'shop/alcohol': O('main', NOTES.alcohol, 35),
  'shop/cosmetics': O('main', undefined, 35),
  'shop/car_parts': O('main', undefined, 35),
  'shop/craft': O('main', undefined, 35),
  'shop/houseware': O('main', undefined, 35),
  'shop/toys': O('main', undefined, 35),
  'shop/garden_centre': O('main', undefined, 35),
  'shop/outdoor': O('main', undefined, 35),
  'shop/beauty': O('more', undefined, 30),
  'leisure/fitness_centre': O('main', undefined, 30),
  'leisure/sports_centre': O('more', undefined, 25),
  'amenity/car_wash': O('more', undefined, 25),
  'amenity/veterinary': O('more', undefined, 25),
  'amenity/post_office': O('more', undefined, 25),
  'shop/gas': O('more', undefined, 25), // propane / bottled gas, not motor fuel
  'craft/electronics_repair': O('more'),
  'craft/cleaning': O('more'),
  'craft/signmaker': O('more'),
  'craft/glaziery': O('more'),
  'craft/locksmith': O('more'),
  'craft/key_cutter': O('more'),
};

/** shop=* values we never import (not card-spending relevant, or cannot be paid by card). */
export const SHOP_DENY = new Set([
  'car', 'truck', 'motorcycle', 'boat', 'caravan', 'money_lender', 'pawnbroker', 'erotic', 'cannabis',
  'bookmaker', 'lottery', 'funeral_directors', 'e-cigarette', 'tobacco', 'vacant', 'mall', 'ticket',
  'plant_hire', 'truck_repair', 'agrarian', 'country_store', 'weapons',
]);

/** Brands also listed under these tags are vehicle makers; their chargers/shops would mislead, so drop them. */
export const IDENTITY_DENY = new Set(['shop/car', 'shop/motorcycle', 'shop/truck']);

export function mapTag(tagPath: string): TagMapping | null {
  if (TAG_MAP[tagPath]) return TAG_MAP[tagPath];
  const [k, v] = tagPath.split('/');
  if (k === 'shop' && v && !SHOP_DENY.has(v)) return O('more');
  return null;
}
