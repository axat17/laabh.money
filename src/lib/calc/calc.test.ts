import { describe, expect, it } from 'vitest';
import { CALC_GROUPS } from './types';
import { CALCS, calcById } from './defs';
import { borrowFrom, grow, lasts, monthlyPayment, monthsToGoal, owedAfter, saveEachMonth, trueApr } from './math';
import { federalTax, STANDARD, TOPS, workerTax } from './tax';

const run = (id: string, over: Record<string, number | string> = {}) => {
  const c = calcById(id)!, v = { ...Object.fromEntries(c.fields.map(f => [f.id, f.def])), ...over };
  return c.run(k => Number(v[k]) || 0, k => String(v[k] ?? ''));
};
const fact = (o: ReturnType<typeof run>, label: string) => o.facts.find(f => f[0] === label)?.[1];
const BAD = /NaN|Infinity|undefined|null|\$-|--/;
const BANNED = /\b(benefits?|credits?(?! (?:cards?|scores?))|perks?|multipliers?|\d+(\.\d+)?x|valuation|currency|period|monthly|quarterly|anniversary|annual fee|net value|wallet|merchants?|export|import|rotating|missed)\b/i;

describe('every calculator', () => {
  it('has a unique id and a known group', () => {
    expect(new Set(CALCS.map(c => c.id)).size).toBe(CALCS.length);
    expect(CALCS.length).toBeGreaterThanOrEqual(38);
    for (const c of CALCS) { expect(CALC_GROUPS.map(g => g[0])).toContain(c.group); expect(new Set(c.fields.map(f => f.id)).size).toBe(c.fields.length); }
  });
  it.each(CALCS.map(c => [c.id]))('%s: answers with its starting numbers, all zeros and big numbers', id => {
    const c = calcById(id)!;
    const start = run(id); expect(start.warn).toBeUndefined(); expect(start.value).not.toBe('');
    const num = (n: number) => Object.fromEntries(c.fields.filter(f => f.kind !== 'choice').map(f => [f.id, Math.min(n, f.max ?? n)]));
    for (const o of [start, run(id, num(0)), run(id, num(1)), run(id, num(5_000_000)), run(id, num(20))]) {
      const text = [o.label, o.value, o.sub ?? '', o.warn ?? '', ...o.facts.flat(), ...(o.notes ?? [])].join(' | ');
      expect(text).not.toMatch(BAD);
      for (const s of o.lines?.series ?? []) expect(s.values.every(Number.isFinite)).toBe(true);
      expect((o.split ?? []).every(x => Number.isFinite(x.value))).toBe(true);
    }
    for (const f of c.fields.filter(x => x.options)) for (const [v] of f.options!) { const o = run(id, { [f.id]: v }); expect(`${o.value} ${o.warn}`).not.toMatch(/NaN|Infinity/); }
  });
  it('uses plain words', () => {
    for (const c of CALCS) { const o = run(c.id); expect([c.title, c.what, ...c.fields.flatMap(f => [f.label, f.hint ?? '']), o.label, o.value, o.sub ?? '', ...o.facts.flat(), ...(o.notes ?? [])].join(' ')).not.toMatch(BANNED); }
  });
});

describe('money math', () => {
  it('matches known answers', () => {
    expect(monthlyPayment(200000, 6, 360)).toBeCloseTo(1199.1, 0);
    expect(borrowFrom(1199.1, 6, 360)).toBeCloseTo(200000, -2);
    expect(grow(1000, 0, 12, 1)).toBeCloseTo(1126.83, 1);
    expect(grow(0, 100, 0, 2)).toBe(2400);
    expect(saveEachMonth(0, 0, 1200, 12)).toBe(100);
    expect(grow(500, saveEachMonth(500, 5, 20000, 36), 5, 3)).toBeCloseTo(20000, -1);
    expect(monthsToGoal(0, 100, 0, 1000)).toBe(10); expect(monthsToGoal(0, 0, 5, 1000)).toBeNull();
    expect(owedAfter(200000, 6, 360, 360)).toBe(0); expect(owedAfter(200000, 6, 360, 60)).toBeCloseTo(186108, -2);
    expect(trueApr(10000, monthlyPayment(10000, 9, 36), 36)).toBeCloseTo(9, 1);
    expect(trueApr(9500, monthlyPayment(10000, 9, 36), 36)).toBeGreaterThan(12);
    expect(lasts(1000, 100, 0, 0).months).toBe(10); expect(lasts(1e6, 100, 5, 2).months).toBeNull();
  });
  it('payday loan: $75 on $500 for 14 days is 391% a year', () => expect(run('payday').value).toBe('391%'));
  it('rent or buy, refinance and points answer sensibly', () => {
    expect(run('rent-or-buy', { rent: 200 }).value).toMatch(/^Renting/); expect(run('rent-or-buy', { rent: 6000 }).value).toMatch(/^Buying/);
    expect(run('refinance', { new: 9 }).value).toBe('Your payment goes up');
    expect(run('points', { low: 8 }).warn).toBeTruthy();
    expect(run('compare-loans', { a: 5, b: 5, bf: 0 }).value).toBe('They cost the same');
  });
  it('Social Security: 70% at 62, 124% at 70', () => { const o = run('social-security', { full: 1000 }); expect(fact(o, 'At 62, a month')).toBe('$700'); expect(fact(o, 'At 70, a month')).toBe('$1,240'); });
});

describe('2027 tax', () => {
  it('is zero up to the standard deduction and climbs by bracket', () => {
    expect(federalTax(STANDARD.single, 'single')).toBe(0);
    expect(federalTax(STANDARD.single + 12800, 'single')).toBeCloseTo(1280, 5);
    expect(federalTax(STANDARD.joint + 104050, 'joint')).toBeCloseTo(2560 + 9414, 5);
    for (const t of Object.values(TOPS)) expect([...t].sort((a, b) => a - b)).toEqual(t);
  });
  it('Social Security stops at the wage limit', () => { expect(workerTax(100000, 'single')).toBeCloseTo(7650, 5); expect(workerTax(192300, 'single') - 192300 * 0.0145).toBeCloseTo(11922.6, 1); expect(workerTax(300000, 'single')).toBeCloseTo(11922.6 + 4350 + 900, 1); });
});
