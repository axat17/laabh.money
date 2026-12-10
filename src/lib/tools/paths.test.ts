import { describe, expect, it } from 'vitest';
import airlines from '../../data/airlines.json';
import { AirlinesFile, type AirlineEntry } from '../schema';
import { pathsTo, reachableAirlines } from './paths';
import currencies from '../../../public/data/currencies.json';

const A = AirlinesFile.parse(airlines) as AirlineEntry[];
const cur = (...names: string[]) => ({ partners: names.map(name => ({ name, type: 'airline' as const, ratio: '1:1' })) });

describe('airlines data', () => {
  it('covers every airline partner in currencies.json', () => {
    const known = new Set(A.map(a => a.program));
    for (const c of currencies as { partners: { name: string; type: string }[] }[]) for (const p of c.partners) if (p.type === 'airline') expect(known.has(p.name)).toBe(true);
  });
  it('has 23 unique programs', () => { expect(A).toHaveLength(23); expect(new Set(A.map(a => a.program)).size).toBe(23); });
});

describe('pathsTo', () => {
  it('direct partner is 1 step and nothing longer', () => {
    const r = pathsTo(cur('United MileagePlus', 'ANA Mileage Club'), 'United', A);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ steps: 1, via: 'United MileagePlus' });
  });
  it('same alliance is 2 steps, no duplicates', () => {
    const r = pathsTo(cur('ANA Mileage Club', 'Air Canada Aeroplan'), 'United', A);
    expect(r.map(p => p.via).sort()).toEqual(['ANA Mileage Club', 'Air Canada Aeroplan']);
    expect(r.every(p => p.steps === 2)).toBe(true);
    expect(new Set(r.map(p => p.via)).size).toBe(r.length);
  });
  it('different alliance gives nothing', () => { expect(pathsTo(cur('ANA Mileage Club'), 'Delta', A)).toEqual([]); });
  it('non-alliance airline only works directly', () => {
    expect(pathsTo(cur('ANA Mileage Club'), 'Emirates', A)).toEqual([]);
    expect(pathsTo(cur('Emirates Skywards'), 'Emirates', A)).toHaveLength(1);
  });
  it('unknown airline is empty', () => { expect(pathsTo(cur('ANA Mileage Club'), 'Nope Air', A)).toEqual([]); });
});

describe('reachableAirlines', () => {
  it('lists 1-step first, one row per airline', () => {
    const r = reachableAirlines(cur('ANA Mileage Club', 'Emirates Skywards'), A);
    const names = r.map(x => x.airline);
    expect(new Set(names).size).toBe(names.length);
    expect(names.slice(0, 2).sort()).toEqual(['ANA', 'Emirates']);
    expect(r[0].paths[0].steps).toBe(1);
    expect(r.find(x => x.airline === 'United')?.paths[0].steps).toBe(2);
    expect(names).not.toContain('Delta');
    const firstTwo = r.findIndex(x => x.paths[0].steps === 2);
    expect(r.slice(firstTwo).every(x => x.paths[0].steps === 2)).toBe(true);
  });
});
