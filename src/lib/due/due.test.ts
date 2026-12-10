import { describe, expect, it } from 'vitest';
import { bandOf, dueText, nextOccurrence, parseMoney, sortByDue, summarize, utilizationPct, daysUntil } from './calc';
import { DUE_KEY, parseDue, readDue, writeDue } from './store';
import { dueEvents } from './events';
import { buildIcs } from '../ics';

describe('nextOccurrence', () => {
  it('today counts', () => { expect(nextOccurrence(15, '2026-12-15')).toBe('2026-12-15'); });
  it('later this month / next month', () => {
    expect(nextOccurrence(20, '2026-12-10')).toBe('2026-12-20');
    expect(nextOccurrence(5, '2026-12-10')).toBe('2027-01-05');
  });
  it('year rollover', () => { expect(nextOccurrence(1, '2026-12-31')).toBe('2027-01-01'); });
  it('clamps 29-31 in short months and leap years', () => {
    expect(nextOccurrence(31, '2026-02-10')).toBe('2026-02-28');
    expect(nextOccurrence(30, '2024-02-10')).toBe('2024-02-29');
    expect(nextOccurrence(29, '2026-02-10')).toBe('2026-02-28');
    expect(nextOccurrence(31, '2026-04-30')).toBe('2026-04-30');
    expect(nextOccurrence(31, '2026-01-31')).toBe('2026-01-31');
    expect(nextOccurrence(31, '2026-02-28')).toBe('2026-02-28');
    expect(nextOccurrence(31, '2026-03-01')).toBe('2026-03-31');
    expect(nextOccurrence(30, '2026-01-31')).toBe('2026-02-28');
  });
  it('days until', () => { expect(daysUntil('2026-12-10', nextOccurrence(15, '2026-12-10'))).toBe(5); expect(dueText(0)).toBe('Due today'); expect(dueText(1)).toBe('Due tomorrow'); expect(dueText(6)).toBe('Due in 6 days'); });
});

describe('utilization', () => {
  it('rounds and handles missing', () => {
    expect(utilizationPct(1200, 10000)).toBe(12);
    expect(utilizationPct(3333, 10000)).toBe(33);
    expect(utilizationPct(1, 3)).toBe(33);
    expect(utilizationPct(0, 10000)).toBe(0);
    expect(utilizationPct(5000, 0)).toBeNull();
    expect(utilizationPct(5000, undefined)).toBeNull();
    expect(utilizationPct(undefined, 5000)).toBeNull();
    expect(utilizationPct(15000, 10000)).toBe(150);
  });
  it('bands', () => { expect(bandOf(29)).toBe('good'); expect(bandOf(30)).toBe('okay'); expect(bandOf(50)).toBe('okay'); expect(bandOf(51)).toBe('high'); });
  it('summary only counts cards with limit and balance', () => {
    expect(summarize([{ limitCents: 10000 }, { dueDay: 3 }])).toBeNull();
    expect(summarize([{ limitCents: 10000, balanceCents: 2000 }, { limitCents: 30000, balanceCents: 4000 }, { limitCents: 99900 }])).toEqual({ limitCents: 40000, balanceCents: 6000, pct: 15 });
  });
});

describe('sorting', () => {
  it('soonest first, no due day last, stable', () => {
    const items = [{ n: 'a' }, { n: 'b', d: 20 }, { n: 'c', d: 12 }, { n: 'd' }, { n: 'e', d: 5 }];
    expect(sortByDue(items, i => (i as { d?: number }).d, '2026-12-10').map(i => i.n)).toEqual(['c', 'b', 'e', 'a', 'd']);
  });
});

describe('parseMoney', () => {
  it('parses', () => { expect(parseMoney('$1,250.50', false)).toBe(125050); expect(parseMoney('0', true)).toBe(0); expect(parseMoney('0', false)).toBeNull(); expect(parseMoney('abc', true)).toBeNull(); });
});

describe('storage', () => {
  it('corrupt data falls back to empty', () => {
    expect(parseDue(null).cards).toEqual({});
    expect(parseDue({ v: 2, cards: {} }).cards).toEqual({});
    expect(readDue({ getItem: () => '{nope', setItem: () => {} }).cards).toEqual({});
  });
  it('drops only bad entries', () => {
    const s = parseDue({ v: 1, cards: { good: { limitCents: 5000, dueDay: 15 }, badDay: { dueDay: 40 }, badFloat: { limitCents: 1.5 }, str: 'x' } });
    expect(Object.keys(s.cards)).toEqual(['good']);
  });
  it('round trips under its own key', () => {
    const mem: Record<string, string> = {};
    const kv = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
    expect(writeDue({ v: 1, cards: { a: { closingDay: 3 } } }, kv)).toBe(true);
    expect(Object.keys(mem)).toEqual([DUE_KEY]);
    expect(DUE_KEY).not.toBe('perkpilot.v1');
    expect(readDue(kv).cards.a).toEqual({ closingDay: 3 });
  });
});

describe('calendar', () => {
  it('one monthly event per card with a due day', () => {
    const ev = dueEvents({ v: 1, cards: { a: { dueDay: 15 }, b: { limitCents: 100 }, c: { dueDay: 31 } } }, [{ id: 'a', name: 'Amex Gold' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], '2026-12-10');
    expect(ev.map(e => e.summary)).toEqual(['Amex Gold payment due', 'C payment due']);
    expect(ev[0].date).toBe('2026-12-15');
    expect(ev[1].rrule).toContain('BYMONTHDAY=31,-1');
    const ics = buildIcs(ev, { leadDays: [3], now: new Date('2026-12-10T00:00:00Z') });
    expect(ics).toContain('TRIGGER:-P3D');
    expect(ics).toContain('SUMMARY:Amex Gold payment due');
  });
});
