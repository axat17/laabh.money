// Pure logic for building the store catalog: NSI parsing, OSM -> PerkPilot mapping, merge with curated data, de-dupe, split.
// No I/O here so it is easy to unit test (see catalog.test.ts). The CLI lives in build-merchants.ts.
import type { CategoryId, Merchant } from '../../src/lib/schema';
import { IDENTITY_DENY, NOTES, mapTag, type TagMapping } from './mapping';

export interface NsiItem {
  displayName: string;
  id?: string;
  locationSet?: { include?: unknown[]; exclude?: unknown[] };
  matchNames?: string[];
  tags?: Record<string, string>;
}
export interface NsiFile { _meta?: { version?: string }; nsi: Record<string, { items?: NsiItem[] }> }

export type Scope = 'us' | 'world';
export interface Candidate { name: string; key: string; aliases: string[]; mapping: TagMapping; tagPath: string; scope: Scope; national?: boolean }
export interface Group {
  key: string; name: string; category: CategoryId; note?: string; aliases: string[];
  tier: 'main' | 'more'; priority: number; tagPaths: string[];
}
export type Entry = Merchant & { tier: 'main' | 'more'; rank: number };

/** Dedupe key: lowercase, accents/punctuation/spaces removed, "&" -> "and", leading "the" dropped. */
export function normKey(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '').replace(/ /g, '');
}

const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\p{Zs}]+$/u;
export const isLatin = (s: string) => LATIN.test(s);

/** Worldwide NSI brands that clearly have no US stores (NSI marks them 001 = world). Keep short; extend as needed. */
export const WORLD_DENY = new Set([
  'carrefour', 'carrefour market', 'carrefour express', 'tesco', 'casino', 'petit casino', 'dia market', 'spar',
  'super c', 'food basics', 'esso', 'agip eni', 'afriquia', 'lukoil', 'caltex', 'beyfin', 'air liquide',
  'dodo pizza', 'es teler 77', 'bonjour', 'm and s simply food', 'mix mateus', 'fort atacadista',
].map(normKey));

/** Is this NSI locationSet in the US? 'us' = US or a US state/region; 'world' = worldwide/Americas; null = not US. */
export function usScope(ls: NsiItem['locationSet']): Scope | null {
  const str = (xs: unknown[] | undefined) => (xs ?? []).filter((x): x is string => typeof x === 'string').map(x => x.toLowerCase());
  const inc = str(ls?.include); const exc = str(ls?.exclude);
  if (exc.some(x => x === 'us' || x === 'us.geojson' || x === '021' || x === '019')) return null;
  if (inc.some(x => x === 'us' || x.startsWith('us-') || x === '021')) return 'us';
  if (inc.some(x => x === '001' || x === '019')) return 'world';
  return null;
}

/** Aliases like "lidl deutschland" or "walmart de méxico" are other countries' branches; skip them. */
const FOREIGN_ALIAS = /\b(deutschland|espa[nñ]a|france|italia|australia|uk|m[eé]xico|canada|polska|nederland|belgi[eë]|schweiz|suisse|[oö]sterreich|ireland|india|japan|china|brasil|brazil)\b/i;

export const stripParen = (s: string) => s.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

/** Turn the NSI file into candidates (one per brand item that maps to a PerkPilot category and is present in the US). */
export function collectCandidates(file: NsiFile): Candidate[] {
  const out: Candidate[] = [];
  const vehicleMakers = new Set<string>();
  for (const [path, tree] of Object.entries(file.nsi)) {
    if (!path.startsWith('brands/')) continue;
    const tagPath = path.slice('brands/'.length);
    if (IDENTITY_DENY.has(tagPath)) for (const it of tree.items ?? []) vehicleMakers.add(normKey(stripParen(it.displayName)));
  }
  for (const [path, tree] of Object.entries(file.nsi)) {
    if (!path.startsWith('brands/')) continue;
    const tagPath = path.slice('brands/'.length);
    const mapping = mapTag(tagPath);
    if (!mapping) continue;
    for (const it of tree.items ?? []) {
      const scope = usScope(it.locationSet);
      if (!scope || !it.displayName || !isLatin(it.displayName)) continue;
      // NSI disambiguates same-named brands with "(USA)", "(Kansas City)" etc.; users never type those.
      const name = stripParen(it.displayName) || it.displayName.trim();
      const key = normKey(name);
      if (!key || vehicleMakers.has(key)) continue;
      if (scope === 'world' && WORLD_DENY.has(key)) continue;
      const t = it.tags ?? {};
      const aliasPool = [t.brand, t['brand:en'], t.name, t['name:en'], ...(it.matchNames ?? [])];
      const aliases = aliasPool.filter((a): a is string => !!a && isLatin(a) && !FOREIGN_ALIAS.test(a) && normKey(a) !== key);
      const national = scope === 'us' && (it.locationSet?.include ?? []).some(x => typeof x === 'string' && x.toLowerCase() === 'us');
      out.push({ name, key, aliases, mapping, tagPath, scope, national });
    }
  }
  return out;
}

/** Merge candidates with the same key into one brand, picking the strongest category and adding combo notes. */
export function groupCandidates(cands: Candidate[]): Group[] {
  const by = new Map<string, Candidate[]>();
  for (const c of cands) (by.get(c.key) ?? by.set(c.key, []).get(c.key)!).push(c);
  const groups: Group[] = [];
  for (const [key, cs] of by) {
    const hasUs = cs.some(c => c.scope === 'us');
    const pool = hasUs ? cs.filter(c => c.scope === 'us') : cs;
    const best = [...pool].sort((a, b) => b.mapping.priority - a.mapping.priority || a.tagPath.localeCompare(b.tagPath))[0];
    const tags = new Set(cs.map(c => c.tagPath));
    let category = best.mapping.category; let note = best.mapping.note;
    const fuel = tags.has('amenity/fuel');
    if (best.tagPath === 'shop/convenience' && fuel) { category = 'gas'; note = NOTES.convenienceFuel; }
    else if (best.tagPath === 'amenity/fuel' && tags.has('shop/convenience')) note = NOTES.convenienceFuel;
    else if (category === 'groceries' && best.tagPath === 'shop/supermarket' && fuel) note = NOTES.supermarketFuel;
    // Worldwide phone shops (Xiaomi, Huawei...) are electronics makers, not US carriers.
    if (category === 'utilities' && !hasUs) { category = 'other'; note = undefined; }
    const tier: Group['tier'] = hasUs && pool.some(c => c.mapping.tier === 'main') ? 'main' : 'more';
    const aliases = uniqAliases(cs.flatMap(c => c.aliases), key);
    groups.push({ key, name: best.name, category, note, aliases, tier, priority: best.mapping.priority + (hasUs ? 0 : -15) + (cs.some(c => c.national) ? 5 : 0), tagPaths: [...tags].sort() });
  }
  return groups;
}

export function uniqAliases(xs: string[], selfKey: string, existing: string[] = [], cap = 8): string[] {
  const seen = new Set([selfKey, ...existing.map(normKey)]);
  const out: string[] = [];
  for (const a of xs) {
    const t = a.trim(); const k = normKey(t);
    if (!t || !k || seen.has(k)) continue;
    seen.add(k); out.push(t);
    if (out.length >= cap) break;
  }
  return out;
}

export interface RegionalGrocer { name: string; aliases?: string[]; note?: string }

/**
 * Merge order (first wins on category/note/overrides): curated (hand-maintained, existing merchants.json) >
 * regional grocers hand list > NSI. Later sources may only ADD aliases to earlier entries.
 * An NSI brand whose name equals a curated ALIAS with the same category becomes its own entry but inherits the
 * curated note and overrides (the curator said they are the same thing).
 */
export function mergeCatalog(curated: Merchant[], regional: RegionalGrocer[], groups: Group[]): Entry[] {
  const out = new Map<string, Entry>();
  const curatedAlias = new Map<string, Merchant>();
  const regionalAlias = new Map<string, string>();
  for (const m of curated) {
    const k = normKey(m.name);
    if (out.has(k)) throw new Error(`curated.json: duplicate merchant "${m.name}"`);
    out.set(k, { ...m, aliases: [...m.aliases], overrides: [...m.overrides], tier: 'main', rank: 1000 });
    for (const a of [...m.aliases, ...m.name.split(' / ')]) if (!curatedAlias.has(normKey(a))) curatedAlias.set(normKey(a), m);
  }
  for (const r of regional) {
    const k = normKey(r.name);
    const hit = out.get(k);
    if (hit) { hit.aliases.push(...uniqAliases(r.aliases ?? [], k, hit.aliases)); continue; }
    const parent = curatedAlias.get(k);
    const note = parent?.category === 'groceries' && parent.note ? parent.note : (r.note ?? NOTES.regional);
    out.set(k, { name: r.name, aliases: uniqAliases(r.aliases ?? [], k), category: 'groceries', note, overrides: [], tier: 'main', rank: 900 });
    for (const a of r.aliases ?? []) regionalAlias.set(normKey(a), k);
  }
  for (const g of [...groups].sort((a, b) => b.priority - a.priority || a.key.localeCompare(b.key))) {
    const target = out.get(g.key) ?? out.get(regionalAlias.get(g.key) ?? '');
    if (target) { target.aliases.push(...uniqAliases([g.name, ...g.aliases], normKey(target.name), target.aliases, 4)); continue; }
    const parent = curatedAlias.get(g.key);
    if (parent && parent.category !== g.category) {
      // The curator filed this name under a merchant with a different category (e.g. "Walmart Supercenter" -> Walmart,
      // other). Curated wins: keep it as an alias only.
      const p = out.get(normKey(parent.name))!;
      p.aliases.push(...uniqAliases([g.name], normKey(p.name), p.aliases, 1));
      continue;
    }
    const inherit = !!parent;
    // "Walmart Neighborhood Market" / "Target Express": a sub-format of a curated general-retail or warehouse merchant
    // codes like the parent, not as a supermarket.
    const prefixParent = g.category === 'groceries'
      ? curated.find(c => (c.category === 'other' || c.category === 'wholesale-clubs') && normKey(g.name).startsWith(normKey(c.name)) && g.name.toLowerCase().startsWith(c.name.toLowerCase() + ' '))
      : undefined;
    if (prefixParent) {
      out.set(g.key, { name: g.name, aliases: g.aliases, category: prefixParent.category, ...(prefixParent.note ? { note: prefixParent.note } : {}), overrides: [], tier: g.tier, rank: g.priority });
      continue;
    }
    const e: Entry = {
      name: g.name, aliases: g.aliases, category: g.category,
      note: inherit && parent!.note ? parent!.note : g.note,
      overrides: inherit ? parent!.overrides.map(o => ({ ...o })) : [],
      tier: g.tier, rank: g.priority,
    };
    if (!e.note) delete e.note;
    out.set(g.key, e);
  }
  applyStorePharmacies(out);
  return [...out.values()];
}

/** "Kroger Pharmacy" codes as Kroger (groceries), not as a drugstore. */
function applyStorePharmacies(out: Map<string, Entry>) {
  for (const e of out.values()) {
    if (e.category !== 'drugstore' || e.overrides.length || e.rank >= 900) continue;
    const m = /^(.*\S)\s+pharmacy$/i.exec(stripParen(e.name));
    if (!m) continue;
    const store = out.get(normKey(m[1]));
    if (store && store.category !== 'drugstore') { e.category = store.category; e.note = NOTES.storePharmacy; }
  }
}

const cmp = (a: Merchant, b: Merchant) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.name.localeCompare(b.name);

/** Serialize: one merchant per line (small diffs in the weekly PR), stable key order. */
export function serialize(ms: Merchant[]): string {
  return '[\n' + ms.map(m => JSON.stringify({
    name: m.name, aliases: m.aliases, category: m.category, ...(m.note ? { note: m.note } : {}), overrides: m.overrides,
  })).join(',\n') + '\n]\n';
}

const strip = (e: Entry): Merchant => {
  const { tier: _t, rank: _r, ...m } = e;
  return m;
};

/**
 * Split into the eagerly loaded main file and the lazy long tail. Curated + regional + 'main'-tier brands go to main;
 * if main is over budget, the lowest-ranked NSI entries are demoted until it fits.
 */
export function splitCatalog(entries: Entry[], mainBudgetBytes: number): { main: Merchant[]; more: Merchant[] } {
  if (mainBudgetBytes === Infinity) return { main: [...entries].sort(cmp).map(strip), more: [] };
  const size = (xs: Entry[]) => Buffer.byteLength(serialize(xs.map(strip)));
  const more = entries.filter(e => e.tier !== 'main');
  const fixed = entries.filter(e => e.tier === 'main' && e.rank >= 900);
  const flex = entries.filter(e => e.tier === 'main' && e.rank < 900).sort((a, b) => b.rank - a.rank || cmp(a, b));
  while (flex.length && size([...fixed, ...flex]) > mainBudgetBytes) {
    more.push(...flex.splice(flex.length - Math.max(1, Math.ceil(flex.length * 0.02))));
  }
  return { main: [...fixed, ...flex].sort(cmp).map(strip), more: more.sort(cmp).map(strip) };
}
