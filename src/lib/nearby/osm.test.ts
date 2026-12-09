import type { Merchant } from '../schema';
import { buildQuery, haversineM, mapOsmToCategory, matchMerchant, normName, parseOverpass, roundCoord } from './osm';

const M = (name: string, category: Merchant['category'], aliases: string[] = []): Merchant => ({ name, category, aliases, overrides: [] });
const merchants: Merchant[] = [
  M("Trader Joe's", 'groceries', ['Trader Joes']), M('Costco', 'wholesale-clubs', ['Costco Wholesale']), M('Costco Gas', 'gas', ['Costco Fuel']),
  M('Walmart', 'other', ['Walmart Supercenter']), M('Giant / Stop & Shop', 'groceries', ['Stop & Shop']), M('CVS Pharmacy', 'drugstore', ['CVS']),
  M('Shell', 'gas'), M('Kroger', 'groceries'), M('7-Eleven', 'gas', ['7 Eleven']), M('Patel Brothers', 'groceries'),
];

describe('nearby: query', () => {
  it('rounds coordinates to 2 decimals and clamps the radius', () => {
    expect(roundCoord(40.71277)).toBe(40.71);
    expect(roundCoord(-74.00597)).toBe(-74.01);
    const q = buildQuery(40.71277, -74.00597, 1500);
    expect(q).toContain('(around:1500,40.71,-74.01)');
    expect(q).not.toContain('40.712');
    expect(q).toMatch(/^\[out:json\]\[timeout:\d+\];/);
    expect(q).toContain('nw(around');
    expect(q).toContain('"amenity"~"^(fuel|');
    expect(buildQuery(0, 0, 99999)).toContain('around:5000,');
    expect(buildQuery(0, 0, 1)).toContain('around:100,');
  });
});

describe('nearby: OSM tags -> category', () => {
  const c = (t: Record<string, string>) => mapOsmToCategory(t);
  it('maps the main kinds', () => {
    expect(c({ shop: 'supermarket' })).toEqual({ category: 'groceries' });
    expect(c({ shop: 'convenience' }).category).toBe('groceries');
    expect(c({ shop: 'convenience' }).caveat).toMatch(/corner stores/);
    expect(c({ shop: 'greengrocer' }).category).toBe('groceries');
    expect(c({ amenity: 'fuel' })).toEqual({ category: 'gas' });
    expect(c({ amenity: 'charging_station' }).caveat).toMatch(/EV/);
    for (const a of ['restaurant', 'fast_food', 'cafe', 'bar']) expect(c({ amenity: a }).category).toBe('dining');
    expect(c({ amenity: 'pharmacy' }).category).toBe('drugstore');
    expect(c({ shop: 'chemist' }).category).toBe('drugstore');
    expect(c({ shop: 'wholesale' }).category).toBe('wholesale-clubs');
    expect(c({ amenity: 'cinema' }).category).toBe('entertainment');
    expect(c({ amenity: 'car_rental' }).category).toBe('travel');
    expect(c({ tourism: 'hotel' }).category).toBe('hotels');
    expect(c({ shop: 'clothes' }).category).toBe('other');
    expect(c({}).category).toBe('other');
  });
});

describe('nearby: brand matching', () => {
  it('normalises names', () => {
    expect(normName("Trader Joe's")).toBe('trader joes');
    expect(normName('Giant / Stop & Shop')).toBe('giant stop and shop');
    expect(normName('Café Olé')).toBe('cafe ole');
  });
  it('matches exact names, aliases and brand tags', () => {
    expect(matchMerchant("Trader Joe's", undefined, merchants)?.name).toBe("Trader Joe's");
    expect(matchMerchant('Store #123', 'Trader Joes', merchants)?.name).toBe("Trader Joe's");
    expect(matchMerchant('Stop & Shop', undefined, merchants)?.name).toBe('Giant / Stop & Shop');
    expect(matchMerchant('CVS', undefined, merchants)?.name).toBe('CVS Pharmacy');
    expect(matchMerchant('7-Eleven', undefined, merchants)?.name).toBe('7-Eleven');
    expect(matchMerchant('Patel Brothers', undefined, merchants)?.category).toBe('groceries');
  });
  it('prefix matches prefer the longest key and the category hint', () => {
    expect(matchMerchant('Walmart Supercenter #42', undefined, merchants)?.name).toBe('Walmart');
    expect(matchMerchant('Costco Fuel', undefined, merchants, 'gas')?.name).toBe('Costco Gas');
    const [gas] = parseOverpass({ elements: [{ type: 'node', id: 9, lat: 1, lon: 1, tags: { amenity: 'fuel', name: 'Costco Gasoline', brand: 'Costco' } }] }, { lat: 1, lon: 1 }, merchants);
    expect(gas).toMatchObject({ category: 'gas', merchant: { name: 'Costco Gas' } });
    expect(matchMerchant('Costco Wholesale', 'Costco', merchants, 'wholesale-clubs')?.name).toBe('Costco');
  });
  it('does not match unrelated names', () => {
    expect(matchMerchant("Joe's Pizza", undefined, merchants)).toBeUndefined();
    expect(matchMerchant('Shellfish Shack', undefined, merchants)).toBeUndefined();
    expect(matchMerchant(undefined, undefined, merchants)).toBeUndefined();
  });
});

describe('nearby: distance + parsing', () => {
  it('haversine is about right', () => {
    expect(haversineM(0, 0, 0, 0)).toBe(0);
    const d = haversineM(40.7484, -73.9857, 40.7580, -73.9855); // Empire State -> Times Sq ~1.07 km
    expect(d).toBeGreaterThan(1000); expect(d).toBeLessThan(1150);
  });
  it('parses, classifies, sorts by distance, dedupes and limits', () => {
    const o = { lat: 40.75, lon: -73.99 };
    const json = { elements: [
      { type: 'node', id: 1, lat: 40.76, lon: -73.99, tags: { shop: 'supermarket', name: "Trader Joe's", 'addr:housenumber': '675', 'addr:street': '6th Ave', 'addr:city': 'New York' } },
      { type: 'way', id: 2, center: { lat: 40.751, lon: -73.99 }, tags: { amenity: 'fuel', name: 'Kroger Fuel', brand: 'Kroger' } },
      { type: 'node', id: 3, lat: 40.7502, lon: -73.99, tags: { shop: 'supermarket', name: 'Walmart Supercenter' } },
      { type: 'node', id: 4, lat: 40.7503, lon: -73.99, tags: { shop: 'supermarket', name: 'Walmart Supercenter' } },
      { type: 'node', id: 5, lat: 40.7504, lon: -73.99, tags: { amenity: 'cafe' } }, // no name: skipped
      { type: 'node', id: 6, tags: { shop: 'bakery', name: 'No coords' } },
      { type: 'node', id: 7, lat: 40.752, lon: -73.99, tags: { shop: 'convenience', name: 'Corner Deli' } },
    ] };
    const r = parseOverpass(json, o, merchants);
    expect(r.map(s => s.name)).toEqual(['Walmart Supercenter', 'Kroger Fuel', 'Corner Deli', "Trader Joe's"]);
    expect(r[0]).toMatchObject({ category: 'other', merchant: { name: 'Walmart' } }); // catalog beats the OSM "supermarket" tag
    expect(r[1]).toMatchObject({ category: 'gas', merchant: undefined, id: 'way/2' });  // brand's gas station is gas
    expect(r[2]).toMatchObject({ category: 'groceries', caveat: expect.stringMatching(/corner/) });
    expect(r[3]).toMatchObject({ address: '675 6th Ave, New York', category: 'groceries' });
    expect(r[3].distanceM).toBeGreaterThan(1000);
    expect(parseOverpass(json, o, merchants, 2)).toHaveLength(2);
    expect(parseOverpass(null, o, merchants)).toEqual([]);
  });
});
