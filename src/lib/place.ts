// Any place works, even one we have never heard of: the best card depends on what KIND of place it is, not on its name.
// So an unknown name only needs one more answer ("a restaurant"), and often the name itself gives it away.
import type { CategoryId, Merchant } from './schema';
import { fuzzyScore, norm } from './search';

export const PLACE_KINDS: { id: CategoryId; label: string; a: string }[] = [
  { id: 'dining', label: 'Restaurant, cafe or bar', a: 'a restaurant' },
  { id: 'groceries', label: 'Grocery store', a: 'a grocery store' },
  { id: 'gas', label: 'Gas station', a: 'a gas station' },
  { id: 'hotels', label: 'Hotel', a: 'a hotel' },
  { id: 'drugstore', label: 'Pharmacy', a: 'a pharmacy' },
  { id: 'other', label: 'Another kind of store', a: 'a regular store' },
];
const MORE_KINDS: typeof PLACE_KINDS = [
  { id: 'entertainment', label: 'Movies or fun', a: 'a fun place to visit' }, { id: 'transit', label: 'Taxi, train or parking', a: 'a ride or parking' }, { id: 'travel', label: 'Travel', a: 'a travel company' },
];
export const kindOf = (id?: string) => [...PLACE_KINDS, ...MORE_KINDS].find(k => k.id === id);

const CLUES: [CategoryId, RegExp][] = [
  // Checked first, so "Pizza Supply Store" or "Sushi Market" are not called restaurants.
  ['groceries', /\b(grocery|grocer|grocers|groceries|supermarket|supermercado|market|mart|bazaar|bazar|farms|food store)\b/],
  ['other', /\b(supply|supplies|hardware|store|shop|outlet|boutique|clinic|dental|salon|repair|auto|equipment)\b/],
  ['drugstore', /\b(pharmacy|drugs|drugstore)\b/],
  ['gas', /\b(gas|fuel|petroleum)\b/],
  ['hotels', /\b(hotel|motel|resort|suites|inn)\b/],
  ['dining', /\b(restaurant|ristorante|restaurante|ramen|pizza|pizzeria|sushi|grill|grille|bistro|brasserie|trattoria|osteria|cafe|coffee|espresso|bakery|bagels?|deli|delicatessen|diner|kitchen|eatery|tavern|pub|bar|brewery|brewing|taproom|steakhouse|steaks?|burgers?|bbq|barbecue|barbeque|smokehouse|tacos?|taqueria|cantina|burritos?|noodles?|pho|thai|biryani|curry|tandoori|dhaba|kabab|kebab|dosa|chaat|chai|tea house|boba|bubble tea|dumplings?|dim sum|hot ?pot|izakaya|teriyaki|hibachi|poke|wings|chicken|seafood|oyster|crab|creamery|ice cream|gelato|donuts?|doughnuts?|pancakes?|waffles?|creperie|juice|sandwich(es)?|subs|falafel|shawarma|gyros?|tapas|pasta|food truck)\b/],
];
/** What kind of place a name sounds like, or undefined when it doesn't say. */
export function guessKind(name: string): CategoryId | undefined {
  const n = norm(name);
  return CLUES.find(([, re]) => re.test(n))?.[0];
}

/** Tidy a typed name for showing: "ani ramen" → "Ani Ramen". Names typed with capitals are left alone. */
export function placeName(typed: string): string {
  const t = typed.replace(/\s+/g, ' ').trim().slice(0, 60);
  return t === t.toLowerCase() ? t.replace(/(^|[\s&-])\p{L}/gu, c => c.toUpperCase()) : t;
}

export const placeLink = (typed: string, kind: CategoryId) => `/which-card/${kind}?at=${encodeURIComponent(placeName(typed))}`;

/** True when a store we know really is the place typed (not just a similar spelling, like "Thai Basil" for "Thai Basin"). */
export function isSameStore(m: Merchant, typed: string): boolean {
  const q = norm(typed).split(' ').filter(Boolean);
  return [m.name, ...m.aliases].some(n => { const w = norm(n).split(' '); return norm(n) === q.join(' ') || q.every(t => w.some(x => x.startsWith(t))); });
}

const store = (m: Merchant) => `/which-card/store/${encodeURIComponent(m.name)}`;
/** Only when a store we know really is the place typed. */
export function resolveKnown(typed: string, matches: Merchant[]): string | undefined {
  const same = matches.find(m => isSameStore(m, typed));
  return same && store(same);
}

/**
 * Where "Find my best card" should go for a typed name: a store we know; else, if the name says what kind of place it is,
 * that answer; else the closest spelling; else nowhere (the page asks what kind of place it is).
 */
export function resolvePlace(typed: string, matches: Merchant[]): string | undefined {
  if (!norm(typed)) return undefined;
  const known = resolveKnown(typed, matches);
  if (known) return known;
  const close = matches[0] && Math.max(...[matches[0].name, ...matches[0].aliases].map(n => fuzzyScore(typed, n))) > 0 ? matches[0] : undefined;
  const oneWord = !norm(typed).includes(' ');
  if (close && oneWord) return store(close); // a one-word typo, like "Starbuks"
  const kind = guessKind(typed);
  return kind ? placeLink(typed, kind) : close ? store(close) : undefined;
}
