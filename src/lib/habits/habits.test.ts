import { describe, expect, it } from 'vitest';
import { fx } from '../../test/fixtures';
import { buildInstances } from '../benefits';
import { buildIcs } from '../ics';
import { addCheckIn, checkedIn, checkInQueue, checkInWords, CHECK_IN_MAX, crossed, milestones, nextStep, shareText, totalUsed, weekOf, weeklyReminder, weeksInRow, yearLook } from './habits';
import { emptyHabits, HABITS_KEY, parseHabits, readHabits, writeHabits } from './store';

const T = '2026-12-24'; // a Thursday
const key = (m: string) => `amex-gold|uber-cash|2026-${m}`;
const wallet = (months: string[], value = 10) => ({
  cardIds: ['amex-gold'], openDates: {},
  used: Object.fromEntries(months.map(m => [key(m), true as const])),
  usage: Object.fromEntries(months.map(m => [key(m), { date: `2026-${m}-05`, valueUsd: value }])),
});

describe('weeks', () => {
  it('a week starts on Monday, also across a year', () => {
    expect(weekOf(T)).toBe('2026-12-21');
    expect(weekOf('2026-12-21')).toBe('2026-12-21');
    expect(weekOf('2026-12-27')).toBe('2026-12-21');
    expect(weekOf('2027-01-01')).toBe('2026-12-28');
  });
  it('counts a week once', () => {
    const h = addCheckIn(addCheckIn(emptyHabits(), T), '2026-12-25');
    expect(h.weeks).toEqual(['2026-12-21']);
    expect(checkedIn(h, T)).toBe(true); expect(checkedIn(h, '2026-12-28')).toBe(false);
  });
  it('a week that is not over does not end a run, and a skipped week is never called a loss', () => {
    const h = { ...emptyHabits(), weeks: ['2026-12-07', '2026-12-14'] };
    expect(weeksInRow(h, T)).toBe(2);
    expect(weeksInRow(addCheckIn(h, T), T)).toBe(3);
    expect(weeksInRow(h, '2027-01-05')).toBe(0);
    expect(checkInWords(h, '2027-01-05')).toBe('You’ve checked in 2 times.');
    expect(checkInWords(emptyHabits(), T)).toMatch(/about a minute/);
  });
});

describe('check-in questions', () => {
  it('asks about unused money that ends soonest, a few at most, never used money', () => {
    const w = { ...wallet([]), cardIds: ['amex-gold', 'amex-platinum'] };
    const q = checkInQueue(buildInstances(fx.cards, w, T), T);
    expect(q.length).toBeGreaterThan(0); expect(q.length).toBeLessThanOrEqual(CHECK_IN_MAX);
    expect(q.every(i => !i.used && i.endDate! >= T)).toBe(true);
    const after = checkInQueue(buildInstances(fx.cards, { ...w, used: { [q[0].usedKey!]: true as const } }, T), T);
    expect(after.some(i => i.usedKey === q[0].usedKey)).toBe(false);
  });
});

describe('milestones', () => {
  it('next step and crossing', () => {
    expect(nextStep(0)).toMatchObject({ from: 0, to: 25, left: 25, pct: 0 });
    expect(nextStep(30)).toMatchObject({ from: 25, to: 50, left: 20, pct: 60 });
    expect(nextStep(20000)).toBeNull();
    expect(crossed(20, 60)).toBe(50); expect(crossed(50, 60)).toBeNull(); expect(crossed(40, 50)).toBe(50);
  });
  it('are earned from real use only', () => {
    const none = milestones(fx.cards, wallet([]), emptyHabits(), T);
    expect(none.filter(m => m.done).map(m => m.id)).toEqual(['first-card']);
    const some = milestones(fx.cards, wallet(['10', '11', '12']), emptyHabits(), T);
    expect(some.filter(m => m.done).map(m => m.id)).toEqual(['first-card', 'first-use', 'money-25']);
    const paid = milestones(fx.cards, wallet(['12'], 5000), emptyHabits(), T);
    expect(paid.find(m => m.id === 'fee')!.done).toBe(true);
    expect(totalUsed(fx.cards, wallet(['11', '12']))).toBe(20);
  });
});

describe('year look-back', () => {
  it('adds up by month, only for that year; sharing names no card', () => {
    const y = yearLook(fx.cards, wallet(['10', '12']), 2026);
    expect(y).toMatchObject({ total: 20, count: 2, topCardId: 'amex-gold', topCardValue: 20 });
    expect(y.months.map(m => m.label)).toEqual(['Oct', 'Dec']);
    expect(yearLook(fx.cards, wallet(['10']), 2025)).toMatchObject({ total: 0, best: null, topCardId: null });
    expect(shareText(y)).toContain('$20'); expect(shareText(y)).not.toMatch(/amex|gold/i);
  });
});

it('weekly reminder is a repeating calendar event', () => {
  const ics = buildIcs([weeklyReminder(T)], { leadDays: [0], now: new Date('2026-12-24T00:00:00Z') });
  expect(ics).toContain('RRULE:FREQ=WEEKLY'); expect(ics).toContain('DTSTART;VALUE=DATE:20261227');
});

describe('storage', () => {
  it('round trip, and bad data becomes empty', () => {
    const m = new Map<string, string>(); const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
    expect(writeHabits({ v: 1, weeks: ['2026-12-21'], off: true }, kv)).toBe(true);
    expect(readHabits(kv)).toEqual({ v: 1, weeks: ['2026-12-21'], off: true });
    m.set(HABITS_KEY, '{nope'); expect(readHabits(kv)).toEqual(emptyHabits());
    expect(parseHabits({ v: 1, weeks: ['x', '2026-12-21', '2026-12-21', 7] })).toEqual({ v: 1, weeks: ['2026-12-21'], off: false });
    expect(writeHabits(emptyHabits(), null)).toBe(false);
  });
});
