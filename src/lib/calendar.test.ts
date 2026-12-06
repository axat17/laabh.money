import { describe, expect, it } from 'vitest';
import { fx } from '../test/fixtures';
import { usedKey } from './benefits';
import { eventsInRange } from './calendar';
import { emptyWallet } from './store';

describe('eventsInRange', () => {
  const w = { ...emptyWallet(), cardIds: ['amex-gold', 'amex-platinum'], openDates: { 'amex-platinum': '2023-03-10' } };
  it('lists quarter deadlines with used state', () => {
    const used = { ...w, used: { [usedKey('amex-gold', 'uber-cash', '2026-11')]: true as const } };
    const ev = eventsInRange(fx.cards, used, '2026-10-01', '2026-12-31');
    const uber = ev.filter(e => e.benefit.id === 'uber-cash');
    expect(uber.map(e => e.date)).toEqual(['2026-10-31', '2026-11-30', '2026-12-31']);
    expect(uber.map(e => e.used)).toEqual([false, true, false]);
    expect(ev.find(e => e.benefit.id === 'saks')!.date).toBe('2026-12-31');
    expect(ev.find(e => e.benefit.id === 'airline-fee')!.date).toBe('2026-12-31');
  });
  it('places anniversary and expiring credits, skips unknown anniversaries', () => {
    const ev = eventsInRange(fx.cards, w, '2027-01-01', '2027-12-31');
    expect(ev.find(e => e.benefit.id === 'clear')!.date).toBe('2027-03-09');
    expect(ev.find(e => e.benefit.id === 'global-entry')!.date).toBe('2027-06-30');
    expect(eventsInRange(fx.cards, { ...w, openDates: {} }, '2027-01-01', '2027-12-31').some(e => e.benefit.id === 'clear')).toBe(false);
  });
});
