import { describe, expect, it } from 'vitest';
import { HOME_STATES } from '../../data/homeCosts';
import { buyerTransferTax, homeCost, mortgageTax, type HomeInput } from './cost';

const st = (c: string) => HOME_STATES.find(s => s.code === c)!;
const base: HomeInput = { price: 400000, downPct: 10, loan: 'normal', apr: 7, years: 30, home: 'house', hoa: 0, first: false, vaAgain: false, vaExempt: false, place: '', own: {}, on: [] };
const amt = (r: ReturnType<typeof homeCost>, id: string) => r.lines.find(l => l.id === id)?.amount;

describe('state figures', () => {
  it('covers all 50 states and DC once, with believable numbers', () => {
    expect(HOME_STATES).toHaveLength(51); expect(new Set(HOME_STATES.map(s => s.code)).size).toBe(51);
    expect([...HOME_STATES].map(s => s.name)).toContain('Wyoming');
    for (const s of HOME_STATES) {
      expect(s.tax, s.code).toBeGreaterThan(0.2); expect(s.tax, s.code).toBeLessThan(2.5);
      expect(s.ins, s.code).toBeGreaterThan(600); expect(s.ins, s.code).toBeLessThan(10000);
      expect(s.buy, s.code).toBeLessThanOrEqual(2); expect(s.loan, s.code).toBeLessThanOrEqual(1);
      expect(s.watch.length, s.code).toBeGreaterThanOrEqual(2); expect(s.price).toBeGreaterThan(100000);
    }
  });
  it('every state gives finite, positive answers for every loan and home', () => {
    for (const s of HOME_STATES) for (const loan of ['normal', 'fha', 'va', 'usda', 'cash'] as const) for (const home of ['house', 'condo', 'new'] as const) for (const price of [0, 90000, 400000, 3e6]) {
      const r = homeCost(s, { ...base, loan, home, price }); 
      expect([r.cash, r.monthly, r.firstYear, r.closing].every(n => Number.isFinite(n) && n >= 0), `${s.code} ${loan} ${home} ${price}`).toBe(true);
      expect(new Set(r.lines.map(l => l.id)).size).toBe(r.lines.length);
    }
  });
});
describe('the sums', () => {
  it('cash needed is the down payment plus every line', () => {
    const r = homeCost(st('OH'), base), up = r.lines.filter(l => !['month', 'maybe'].includes(l.group)).reduce((t, l) => t + l.amount, 0);
    expect(r.cash).toBe(40000 + up); expect(r.monthly).toBe(r.lines.filter(l => l.group === 'month').reduce((t, l) => t + l.amount, 0));
    expect(r.closing / 400000).toBeGreaterThan(0.02); expect(r.closing / 400000).toBeLessThan(0.06);
  });
  it('own numbers replace a line, carry into the paid-ahead lines, and “could come up” lines count only when on', () => {
    const a = homeCost(st('OH'), base), b = homeCost(st('OH'), { ...base, own: { 'm-ins': 500 }, on: ['x-agent'] });
    expect(amt(b, 'pre-ins')).toBe(6000); expect(b.lines.find(l => l.id === 'm-ins')!.edited).toBe(true);
    const c = homeCost(st('OH'), { ...base, on: ['x-agent'] }); expect(c.cash - a.cash).toBe(10000);
  });
  it('cash buyers have no loan lines', () => { const r = homeCost(st('FL'), { ...base, loan: 'cash' }); expect(r.loan).toBe(0); expect(r.lines.some(l => l.group === 'loan' || l.id === 'm-loan' || l.id === 'mortgage-tax')).toBe(false); expect(r.down).toBe(400000); });
  it('government loan fees', () => {
    expect(homeCost(st('OH'), { ...base, loan: 'fha', downPct: 3.5 }).financedFee).toBeCloseTo(386000 * 0.0175, 5);
    expect(homeCost(st('OH'), { ...base, loan: 'va', downPct: 0 }).financedFee).toBeCloseTo(8600, 5);
    expect(homeCost(st('OH'), { ...base, loan: 'va', downPct: 0, vaAgain: true }).financedFee).toBeCloseTo(13200, 5);
    expect(homeCost(st('OH'), { ...base, loan: 'va', downPct: 0, vaExempt: true }).financedFee).toBe(0);
    expect(homeCost(st('OH'), { ...base, loan: 'fha', downPct: 3.5 }).miMonths).toBeNull(); expect(homeCost(st('OH'), { ...base, downPct: 20 }).miMonths).toBe(0);
    expect(homeCost(st('OH'), { ...base, downPct: 1 }).warn[0]).toMatch(/3%/);
  });
});
describe('state taxes', () => {
  const t = (c: string, price: number, first = false, place = '') => Math.round(buyerTransferTax(st(c), { price, first, place }));
  it('follow each state’s own rules', () => {
    expect(t('VT', 400000)).toBe(1000 + 2940);
    expect(t('DC', 399999)).toBe(4400); expect(t('DC', 500000)).toBe(7250); expect(t('DC', 500000, true)).toBe(3625);
    expect(t('NY', 999999)).toBe(0); expect(t('NY', 1000000)).toBe(10000);
    expect(t('NJ', 2000000)).toBe(0); expect(t('TX', 500000)).toBe(0); expect(t('NH', 400000)).toBe(3000);
    expect(t('PA', 300000)).toBe(3000); expect(t('PA', 300000, false, 'phl')).toBe(6867); expect(t('IL', 300000, false, 'chicago')).toBe(2250);
    expect(t('DE', 400000)).toBe(8000); expect(t('DE', 400000, true)).toBe(6000);
  });
  it('tax the mortgage where they should', () => {
    expect(mortgageTax(st('FL'), 300000, '')).toBeCloseTo(1650, 5); expect(mortgageTax(st('GA'), 1e7, '')).toBe(25000);
    expect(mortgageTax(st('NY'), 400000, 'nyc')).toBeCloseTo(7200, 5); expect(mortgageTax(st('NY'), 600000, 'nyc')).toBeCloseTo(11550, 5); expect(mortgageTax(st('CA'), 600000, '')).toBe(0);
  });
});
