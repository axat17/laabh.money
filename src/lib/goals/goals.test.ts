import { describe, expect, it } from 'vitest';
import { centsToText, goalStatus, monthlyNeeded, monthsUntil, parseCents, progressPercent, suggestion } from './calc';
import { GOALS_KEY, parseGoals, readGoals, writeGoals } from './store';
import type { Goal } from './types';

const g = (o: Partial<Goal> = {}): Goal => ({ id: 'a', name: 'Trip', targetCents: 120000, savedCents: 0, createdAt: '2026-01-01', ...o });

describe('months until', () => {
  it('counts whole months and crosses years', () => {
    expect(monthsUntil('2026-11-15', '2027-02-15')).toBe(3);
    expect(monthsUntil('2026-11-15', '2027-02-14')).toBe(2);
    expect(monthsUntil('2026-12-31', '2027-01-31')).toBe(1);
  });
  it('past or same day is 0', () => {
    expect(monthsUntil('2026-12-10', '2026-12-10')).toBe(0);
    expect(monthsUntil('2026-12-10', '2025-01-01')).toBe(0);
  });
});
describe('monthly needed', () => {
  it('rounds up to whole cents', () => { expect(monthlyNeeded(1000, 3)).toBe(334); });
  it('never negative, done is 0, min 1 month', () => {
    expect(monthlyNeeded(-5, 3)).toBe(0); expect(monthlyNeeded(0, 3)).toBe(0); expect(monthlyNeeded(500, 0)).toBe(500);
  });
  it('suggestion: none without a date, none when done or passed', () => {
    expect(suggestion(g(), '2026-12-10')).toBeNull();
    expect(suggestion(g({ targetDate: '2027-06-10', savedCents: 120000 }), '2026-12-10')).toBeNull();
    expect(suggestion(g({ targetDate: '2026-01-10' }), '2026-12-10')).toBeNull();
    expect(suggestion(g({ targetDate: '2027-06-10', savedCents: 20000 }), '2026-12-10')).toEqual({ cents: 16667, months: 6 });
  });
});
describe('progress and status', () => {
  it('clamps percent', () => {
    expect(progressPercent(g({ savedCents: 60000 }))).toBe(50);
    expect(progressPercent(g({ savedCents: 999999 }))).toBe(100);
  });
  it('status', () => {
    expect(goalStatus(g({ targetDate: '2027-01-01' }), '2026-06-01')).toBe('behind');
    expect(goalStatus(g({ targetDate: '2027-01-01', savedCents: 100000 }), '2026-06-01')).toBe('on-track');
    expect(goalStatus(g({ targetDate: '2026-02-01' }), '2026-06-01')).toBe('behind');
    expect(goalStatus(g({ savedCents: 120000 }), '2026-06-01')).toBe('done');
    expect(goalStatus(g(), '2026-06-01')).toBeNull();
  });
});
describe('parse cents', () => {
  it('rounds and rejects bad input', () => {
    expect(parseCents('$1,200.555')).toBe(120056); expect(parseCents('12.5')).toBe(1250);
    for (const t of ['', '-5', 'abc', '0', '99999999999', '1e5']) expect(parseCents(t)).toBeNull();
    expect(parseCents('0', true)).toBe(0); expect(centsToText(1250)).toBe('12.5');
  });
});
describe('storage', () => {
  it('drops only bad goals and survives junk', () => {
    const s = parseGoals({ v: 1, goals: [g(), { id: 'b' }, g({ id: 'c', targetDate: '2026-13-45' }), g({ id: 'a' }), g({ id: 'd', savedCents: -1 })] });
    expect(s.goals.map(x => x.id)).toEqual(['a']);
    expect(parseGoals('nope').goals).toEqual([]);
    const mem = { v: '' as string | null, getItem() { return this.v; }, setItem(_k: string, x: string) { this.v = x; } };
    mem.v = '{bad'; expect(readGoals(mem).goals).toEqual([]);
    expect(writeGoals({ v: 1, goals: [g()] }, mem)).toBe(true); expect(readGoals(mem).goals).toHaveLength(1);
    expect(GOALS_KEY).toBe('perkpilot.goals.v1');
  });
});
