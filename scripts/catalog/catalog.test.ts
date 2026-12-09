import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Merchant } from '../../src/lib/schema';
import { MerchantsFile } from '../../src/lib/schema';
import {
  collectCandidates, groupCandidates, mergeCatalog, normKey, serialize, splitCatalog, usScope, type NsiFile,
} from './catalog';
import { NOTES, mapTag } from './mapping';

const item = (displayName: string, include: unknown[], extra: Partial<{ matchNames: string[]; tags: Record<string, string>; exclude: unknown[] }> = {}) => ({
  displayName, locationSet: { include, ...(extra.exclude ? { exclude: extra.exclude } : {}) }, matchNames: extra.matchNames, tags: extra.tags,
});
const nsi = (trees: Record<string, ReturnType<typeof item>[]>): NsiFile =>
  ({ nsi: Object.fromEntries(Object.entries(trees).map(([k, items]) => [`brands/${k}`, { items }])) });
const build = (file: NsiFile, curated: Merchant[] = [], regional = [] as { name: string; aliases?: string[] }[]) =>
  mergeCatalog(curated, regional, groupCandidates(collectCandidates(file)));
const byName = (xs: Merchant[], n: string) => xs.find(x => x.name === n);

describe('normKey', () => {
  it('ignores case, accents, punctuation, spaces, "&"/"and" and a leading "the"', () => {
    expect(normKey("Lowe's")).toBe(normKey('Lowes'));
    expect(normKey('7-Eleven')).toBe(normKey('7 Eleven'));
    expect(normKey('H Mart')).toBe(normKey('HMart'));
    expect(normKey('Stop & Shop')).toBe(normKey('Stop and Shop'));
    expect(normKey('The Fresh Market')).toBe(normKey('Fresh Market'));
    expect(normKey('Cinépolis')).toBe('cinepolis');
    expect(normKey('Walmart+')).not.toBe(normKey('Walmart'));
  });
});

describe('usScope', () => {
  it('accepts US, US states/regions and worldwide; rejects other countries and US exclusions', () => {
    expect(usScope({ include: ['us'] })).toBe('us');
    expect(usScope({ include: ['us-ca.geojson', 'us-nv.geojson'] })).toBe('us');
    expect(usScope({ include: ['ca', 'gb', 'US'] })).toBe('us');
    expect(usScope({ include: ['001'] })).toBe('world');
    expect(usScope({ include: ['001'], exclude: ['us'] })).toBeNull();
    expect(usScope({ include: ['de', 'fr'] })).toBeNull();
    expect(usScope({ include: [[-74, 40.7, 10]] })).toBeNull();
    expect(usScope(undefined)).toBeNull();
  });
});

describe('mapTag', () => {
  it('maps OSM tags to PerkPilot categories', () => {
    expect(mapTag('shop/supermarket')?.category).toBe('groceries');
    expect(mapTag('amenity/fuel')?.category).toBe('gas');
    expect(mapTag('amenity/fast_food')?.category).toBe('dining');
    expect(mapTag('amenity/pharmacy')?.category).toBe('drugstore');
    expect(mapTag('shop/wholesale')?.category).toBe('wholesale-clubs');
    expect(mapTag('tourism/hotel')?.category).toBe('hotels');
    expect(mapTag('amenity/car_rental')?.category).toBe('travel');
    expect(mapTag('amenity/cinema')?.category).toBe('entertainment');
    expect(mapTag('shop/mobile_phone')?.category).toBe('utilities');
    expect(mapTag('shop/clothes')?.category).toBe('other');
  });
  it('does not treat convenience stores as groceries, and explains why', () => {
    expect(mapTag('shop/convenience')?.category).toBe('other');
    expect(mapTag('shop/convenience')?.note).toBe(NOTES.convenience);
  });
  it('skips irrelevant tags', () => {
    for (const t of ['amenity/atm', 'amenity/bank', 'shop/car', 'shop/cannabis', 'office/insurance', 'advertising/totem']) expect(mapTag(t)).toBeNull();
  });
});

describe('collect + group', () => {
  const file = nsi({
    'shop/supermarket': [
      item('Kroger', ['us'], { matchNames: ['krogers'] }),
      item('Tesco', ['001']),
      item('Edeka', ['de']),
      item('Food City (Arizona)', ['us-az.geojson']),
      item('Food City (Southeast USA)', ['us-tn.geojson']),
    ],
    'amenity/fuel': [item('Kroger', ['us']), item('Sheetz', ['us-pa.geojson'])],
    'shop/convenience': [item('Sheetz', ['us-pa.geojson']), item('Corner Mart', ['us'])],
    'amenity/charging_station': [item('Tesla', ['001'])],
    'shop/car': [item('Tesla', ['001'])],
    'amenity/fast_food': [item('Burger King', ['001'], { matchNames: ['bk'] })],
  });
  const out = build(file);
  it('keeps US + worldwide brands, drops other countries and denylisted world brands', () => {
    expect(byName(out, 'Kroger')).toBeTruthy();
    expect(byName(out, 'Burger King')).toBeTruthy();
    expect(byName(out, 'Edeka')).toBeUndefined();
    expect(byName(out, 'Tesco')).toBeUndefined();
  });
  it('a supermarket that sells fuel stays groceries with a note', () => {
    const k = byName(out, 'Kroger')!;
    expect(k.category).toBe('groceries');
    expect(k.note).toBe(NOTES.supermarketFuel);
    expect(k.aliases).toContain('krogers');
  });
  it('a convenience store with fuel becomes gas; without fuel it is other', () => {
    expect(byName(out, 'Sheetz')?.category).toBe('gas');
    expect(byName(out, 'Corner Mart')?.category).toBe('other');
  });
  it('drops vehicle makers (their chargers would mislead)', () => {
    expect(byName(out, 'Tesla')).toBeUndefined();
  });
  it('strips NSI disambiguation and de-dupes the result', () => {
    expect(out.filter(m => m.name === 'Food City')).toHaveLength(1);
  });
});

describe('mergeCatalog', () => {
  const curated: Merchant[] = [
    { name: 'Walmart', aliases: ['Walmart Supercenter'], category: 'other', note: 'Superstore.', overrides: [] },
    { name: 'Kroger', aliases: ['Ralphs'], category: 'groceries', note: 'Curated note.', overrides: [{ cardId: 'x', category: 'groceries' }] },
    { name: 'Costco', aliases: [], category: 'wholesale-clubs', overrides: [] },
  ];
  const file = nsi({
    'shop/supermarket': [
      item('Kroger', ['us'], { matchNames: ['krogers'] }), item('Ralphs', ['us']), item('Walmart Supercenter', ['us']),
      item('Walmart Neighborhood Market', ['us']), item('Patel Brothers', ['us'], { matchNames: ['patel bros usa'] }),
    ],
    'shop/department_store': [item('Walmart', ['us'])],
    'amenity/pharmacy': [item('Kroger Pharmacy', ['us']), item('Duane Reade', ['us'])],
  });
  const out = build(file, curated, [{ name: 'Patel Brothers', aliases: ['Patel Bros'] }, { name: 'Apna Bazar' }]);

  it('curated category, note and overrides win; NSI only adds aliases', () => {
    const k = byName(out, 'Kroger')!;
    expect(k.category).toBe('groceries');
    expect(k.note).toBe('Curated note.');
    expect(k.overrides).toEqual([{ cardId: 'x', category: 'groceries' }]);
    expect(k.aliases.slice(0, 1)).toEqual(['Ralphs']);
    expect(k.aliases).toContain('krogers');
    expect(byName(out, 'Walmart')!.category).toBe('other');
  });
  it('never drops curated merchants', () => {
    for (const c of curated) expect(byName(out, c.name)).toBeTruthy();
  });
  it('a curated alias with a different category stays an alias (no separate entry)', () => {
    expect(byName(out, 'Walmart Supercenter')).toBeUndefined();
  });
  it('a curated alias with the same category becomes its own entry and inherits note/overrides', () => {
    const r = byName(out, 'Ralphs')!;
    expect(r.category).toBe('groceries');
    expect(r.note).toBe('Curated note.');
    expect(r.overrides).toHaveLength(1);
  });
  it('sub-formats of a curated general-retail store code like the parent', () => {
    const w = byName(out, 'Walmart Neighborhood Market')!;
    expect(w.category).toBe('other');
    expect(w.note).toBe('Superstore.');
  });
  it('store pharmacies code as the store; standalone drugstores stay drugstore', () => {
    expect(byName(out, 'Kroger Pharmacy')).toMatchObject({ category: 'groceries', note: NOTES.storePharmacy });
    expect(byName(out, 'Duane Reade')?.category).toBe('drugstore');
  });
  it('regional grocers are present (even if NSI lacks them) with the regional note, and NSI adds aliases', () => {
    expect(byName(out, 'Apna Bazar')).toMatchObject({ category: 'groceries', note: NOTES.regional });
    const p = byName(out, 'Patel Brothers')!;
    expect(p.note).toBe(NOTES.regional);
    expect(p.aliases).toEqual(expect.arrayContaining(['Patel Bros', 'patel bros usa']));
  });
  it('produces unique names that pass the schema', () => {
    const keys = out.map(m => normKey(m.name));
    expect(new Set(keys).size).toBe(keys.length);
    const { main, more } = splitCatalog(out, Infinity);
    expect(more).toEqual([]);
    expect(MerchantsFile.parse(JSON.parse(serialize(main)))).toHaveLength(out.length);
    expect(main.map(m => m.name)).toEqual([...main.map(m => m.name)].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }) || a.localeCompare(b)));
  });
  it('rejects duplicate curated names', () => {
    expect(() => mergeCatalog([curated[0], { ...curated[0], name: 'WALMART' }], [], [])).toThrow(/duplicate/);
  });
});

describe('splitCatalog', () => {
  const mk = (name: string, tier: 'main' | 'more', rank: number) => ({ name, aliases: [], category: 'other' as const, overrides: [], tier, rank });
  it('keeps curated in main, moves the long tail and lowest-ranked brands out when over budget', () => {
    const entries = [mk('Curated', 'main', 1000), mk('Big', 'main', 100), mk('Small', 'main', 10), mk('Tail', 'more', 50)];
    const all = splitCatalog(entries, Infinity);
    expect(all.main).toHaveLength(4);
    const budget = Buffer.byteLength(serialize(all.main.filter(m => ['Curated', 'Big'].includes(m.name))));
    const s = splitCatalog(entries, budget);
    expect(s.main.map(m => m.name)).toEqual(['Big', 'Curated']);
    expect(s.more.map(m => m.name)).toEqual(['Small', 'Tail']);
  });
});

describe('repo data', () => {
  it('curated.json and regional-grocers.json are valid and contain Patel Brothers', () => {
    const dir = join(__dirname);
    const curated = MerchantsFile.parse(JSON.parse(readFileSync(join(dir, 'curated.json'), 'utf8')));
    expect(curated.length).toBeGreaterThan(100);
    const regional = JSON.parse(readFileSync(join(dir, 'regional-grocers.json'), 'utf8')) as { name: string }[];
    expect(regional.map(r => r.name)).toContain('Patel Brothers');
  });
});
