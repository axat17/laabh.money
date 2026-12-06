import { describe, expect, it } from 'vitest';
import { fx } from '../test/fixtures';
import { benefitEvents, buildIcs, esc, fold } from './ics';
import { emptyWallet } from './store';

const now = new Date('2026-12-06T12:00:00Z');
const today = '2026-12-06';

describe('ics', () => {
  it('escapes and folds', () => {
    expect(esc('a,b;c\nd\\')).toBe('a\\,b\;c\\nd\\\\');
    const f = fold('X:' + 'é'.repeat(100));
    for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(f.replace(/\r\n /g, '')).toBe('X:' + 'é'.repeat(100));
  });
  it('builds calendar with recurrence and alarms', () => {
    const w = { ...emptyWallet(), cardIds: ['amex-gold', 'amex-platinum'], openDates: { 'amex-platinum': '2023-03-10' } };
    const ev = benefitEvents(fx.cards, w, today);
    const gold = ev.find(e => e.uid === 'amex-gold-uber-cash')!;
    expect(gold.date).toBe('2026-12-31'); expect(gold.rrule).toBe('FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=-1');
    expect(ev.find(e => e.uid === 'amex-platinum-saks')!.rrule).toBe('FREQ=MONTHLY;INTERVAL=6;BYMONTHDAY=-1');
    expect(ev.find(e => e.uid === 'amex-platinum-airline-fee')!.rrule).toBe('FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=-1');
    const clear = ev.filter(e => e.uid.startsWith('amex-platinum-clear'));
    expect(clear.length).toBe(2); expect(clear[0].date).toBe('2027-03-09'); expect(clear[0].rrule).toBeUndefined();
    expect(ev.find(e => e.uid === 'amex-platinum-global-entry-expiry')!.date).toBe('2027-06-30');
    const ics = buildIcs(ev, { leadDays: [7, 1], now });
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(ev.length);
    expect(ics.match(/TRIGGER:-P7D/g)!.length).toBe(ev.length);
    expect(ics).toContain('TRIGGER:-P1D'); expect(ics).toContain('DTSTAMP:20261206T120000Z'); expect(ics).toContain('DTSTART;VALUE=DATE:20261231');
  });
  it('skips anniversary credits without open date; supports custom lead times', () => {
    const ev = benefitEvents(fx.cards, { ...emptyWallet(), cardIds: ['amex-platinum'] }, today);
    expect(ev.some(e => e.uid.includes('clear'))).toBe(false);
    const ics = buildIcs(ev.slice(0, 1), { leadDays: [30, 0], now });
    expect(ics).toContain('TRIGGER:-P30D'); expect(ics).toContain('TRIGGER:-P0D'); expect(ics).not.toContain('TRIGGER:-P7D');
  });
});
