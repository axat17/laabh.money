import { describe, expect, it } from 'vitest';
import { fx } from '../../test/fixtures';
import { PRESETS } from './planner';
import { blockEnd, blockStart, blockWords, bonusWords, DEFAULT_SPEND, matchingPreset, paceWords, parseAmount, pointsName, pointsToDollars, ratioWords, spendOrDefault, stepValue } from './words';

describe('tools words', () => {
  it('falls back to Typical family spending', () => {
    expect(spendOrDefault({})).toEqual({ spend: DEFAULT_SPEND, isDefault: true });
    expect(spendOrDefault({ gas: 0 }).isDefault).toBe(true);
    expect(spendOrDefault({ gas: 50 })).toEqual({ spend: { gas: 50 }, isDefault: false });
    expect(DEFAULT_SPEND.groceries).toBeGreaterThan(0);
    expect(matchingPreset(PRESETS[1].spend)).toBe(PRESETS[1].id);
    expect(matchingPreset({ ...DEFAULT_SPEND, gas: 1 })).toBeNull();
  });
  it('steppers never go below zero and snap to the step', () => {
    expect(stepValue(100, 25)).toBe(125);
    expect(stepValue(10, -25)).toBe(0);
    expect(stepValue(110, 25)).toBe(125);
    expect(stepValue(NaN, 50)).toBe(50);
    expect(parseAmount('$1,200')).toBe(1200);
    expect(parseAmount('abc')).toBe(0);
    expect(parseAmount('-5')).toBe(0);
  });
  it('names points plainly', () => {
    expect(pointsName({ id: 'amex-mr', issuer: 'American Express', type: 'points' })).toBe('Amex points');
    expect(pointsName({ id: 'x', issuer: 'Foo Bank', type: 'miles' })).toBe('Foo Bank miles');
    for (const c of fx.currencies) expect(pointsName(c)).not.toMatch(/rewards|membership|ultimate/i);
  });
  it('says ratios in words', () => {
    expect(ratioWords('1:1', 'Amex points', 'airline')).toBe('1,000 Amex points become 1,000 miles');
    expect(ratioWords('1:2', 'Amex points', 'hotel')).toBe('1,000 Amex points become 2,000 hotel points');
    expect(ratioWords('5:4', 'Amex points', 'airline')).toBe('1,000 Amex points become 800 miles');
  });
  it('3-month blocks, bonuses, pace, points', () => {
    expect(blockWords(4)).toBe('Oct – Dec');
    expect(blockStart(2027, 1)).toBe('2027-01-01');
    expect(blockEnd(2027, 1)).toBe('2027-03-31');
    expect(bonusWords({ amount: 60000, unit: 'points', spendUsd: 4000, months: 3 })).toBe('60,000 points');
    expect(bonusWords({ amount: 200, unit: 'usd', spendUsd: 500, months: 3 })).toBe('$200 cash back');
    expect(paceWords(0, 30)).toBeNull();
    expect(paceWords(3000, 84)).toBe('about $250 a week');
    expect(paceWords(100, 3)).toBe('about $100 this week');
    expect(pointsToDollars(60000, 1.5)).toBe(900);
  });
});
