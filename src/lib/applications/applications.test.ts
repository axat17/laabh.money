import { describe, expect, it } from 'vitest';
import rules from '../../data/appRules.json';
import { AppRulesFile } from './rules';
import { APPS_KEY, parseApps, readApps, writeApps } from './store';
import { chaseStatus, countLast24, countsFor24, dropOffDate, feeEvents, feeMonthFor, feeRows, feeText, nextFeeDate, sortApps } from './calc';
import { buildIcs } from '../ics';
import type { Application } from './types';

const app = (o: Partial<Application> & { id: string }): Application => ({ name: 'Card', applied: '2025-01-01', outcome: 'approved', personal: true, ...o });
const T = '2026-12-10';

describe('24-month window', () => {
  it('boundary day counts, a day earlier does not', () => {
    expect(countsFor24(app({ id: 'a', applied: '2024-12-10' }), T)).toBe(true);
    expect(countsFor24(app({ id: 'a', applied: '2024-12-09' }), T)).toBe(false);
  });
  it('leap day: opened Feb 29 2024 counts through Feb 28 2026, gone Mar 1', () => {
    const a = app({ id: 'a', applied: '2024-02-29' });
    expect(countsFor24(a, '2026-02-28')).toBe(true);
    expect(countsFor24(a, '2026-03-01')).toBe(false);
    expect(dropOffDate(a)).toBe('2026-03-01');
  });
  it('only approved personal cards count; opened date wins; future opens do not', () => {
    const apps = [app({ id: '1' }), app({ id: '2', outcome: 'declined' }), app({ id: '3', outcome: 'pending' }), app({ id: '4', personal: false }),
      app({ id: '5', applied: '2020-01-01', opened: '2026-01-01' }), app({ id: '6', opened: '2027-01-01' })];
    expect(countLast24(apps, T)).toBe(2);
  });
  it('drop-off is the day after 24 months', () => { expect(dropOffDate(app({ id: 'a', applied: '2025-01-15' }))).toBe('2027-01-16'); });
});

describe('Chase status', () => {
  const five = ['2025-01-15', '2025-03-01', '2025-06-01', '2025-09-01', '2025-11-01'].map((d, i) => app({ id: String(i), applied: d }));
  it('bands', () => {
    expect(chaseStatus(five.slice(0, 4), T).band).toBe('under');
    expect(chaseStatus(five, T).band).toBe('at');
    expect(chaseStatus([...five, app({ id: 'x', applied: '2026-02-01' })], T).band).toBe('over');
  });
  it('drop text names the date you fall under 5', () => {
    expect(chaseStatus(five, T).dropText).toBe('You drop to 4 on January 16, 2027.');
    const six = [...five, app({ id: 'x', applied: '2026-02-01' })];
    expect(chaseStatus(six, T).dropText).toBe('You drop to 4 on March 2, 2027.');
    expect(chaseStatus([], T).dropText).toBeNull();
    expect(chaseStatus(five.slice(0, 2), T).dropText).toMatch(/oldest counted card drops off on January 16, 2027/);
  });
});

describe('sorting', () => {
  it('newest first, later-added first on ties', () => {
    expect(sortApps([app({ id: 'a', applied: '2025-01-01' }), app({ id: 'b', applied: '2026-01-01' }), app({ id: 'c', applied: '2026-01-01' })]).map(a => a.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('storage', () => {
  const mem = () => { const m: Record<string, string> = {}; return { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v; } }; };
  it('round trips under its own key', () => {
    const s = mem(); const st = { v: 1 as const, apps: [app({ id: 'a', note: 'hi' })], feeMonths: { 'amex-gold': 3 } };
    expect(writeApps(st, s)).toBe(true); expect(s.getItem(APPS_KEY)).toBeTruthy(); expect(s.getItem('perkpilot.v1')).toBeNull();
    expect(readApps(s)).toEqual(st);
  });
  it('drops only bad entries', () => {
    const r = parseApps({ v: 1, apps: [app({ id: 'ok' }), { id: 'bad', name: '', applied: 'x' }, app({ id: 'ok' }), app({ id: 'b2', applied: '2025-02-30' })], feeMonths: { a: 3, b: 13, c: 'x' } });
    expect(r.apps.map(a => a.id)).toEqual(['ok']); expect(r.feeMonths).toEqual({ a: 3 });
  });
  it('corrupt data becomes empty', () => {
    expect(parseApps(null).apps).toEqual([]); expect(parseApps({ v: 2 }).apps).toEqual([]);
    expect(readApps({ getItem: () => '{nope', setItem: () => {} }).apps).toEqual([]);
    expect(writeApps({ v: 1, apps: [], feeMonths: {} }, null)).toBe(false);
  });
});

describe('yearly fees', () => {
  const cards = [{ id: 'a', name: 'Alpha', annualFeeUsd: 95 }, { id: 'b', name: 'Beta', annualFeeUsd: 0 }, { id: 'c', name: 'Gamma', annualFeeUsd: 250 }, { id: 'd', name: 'Delta', annualFeeUsd: 550 }];
  it('next fee date and "same month I opened it"', () => {
    expect(nextFeeDate(12, T)).toBe('2026-12-01'); expect(nextFeeDate(3, T)).toBe('2027-03-01');
    const apps = [app({ id: '1', cardId: 'c', applied: '2025-05-20' }), app({ id: '2', cardId: 'c', applied: '2025-08-02', outcome: 'declined' })];
    expect(feeMonthFor('c', 0, apps)).toBe(5); expect(feeMonthFor('c', undefined, [])).toBeNull(); expect(feeMonthFor('c', 7, apps)).toBe(7);
  });
  it('sorted soonest first, no-fee cards skipped, unset last', () => {
    const rows = feeRows(cards, { a: 2, c: 0 }, [app({ id: '1', cardId: 'c', applied: '2025-01-20' })], T);
    expect(rows.map(r => r.cardId)).toEqual(['c', 'a', 'd']);
    expect(feeText(rows[0])).toBe('Fee of $250 posts in January (in 22 days)'); expect(feeText(rows[2])).toBe('Set the month');
  });
  it('makes a yearly event with a 30 day reminder', () => {
    const ics = buildIcs(feeEvents(feeRows(cards, { a: 2 }, [], T)), { leadDays: [30], now: new Date('2026-12-10T00:00:00Z') });
    expect(ics).toContain('RRULE:FREQ=YEARLY'); expect(ics).toContain('TRIGGER:-P30D'); expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });
});

describe('appRules.json', () => {
  it('validates, is marked unverified-from-training, and is worded softly', () => {
    const p = AppRulesFile.safeParse(rules); expect(p.success, JSON.stringify(p.error?.issues)).toBe(true);
    for (const r of rules) { expect(r.verified).toBe('2026-12-10'); expect(r.confidence).toBe('from-training-needs-check'); expect(r.source).toMatch(/confirm with the issuer/); }
  });
});
