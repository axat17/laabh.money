import { describe, expect, it } from 'vitest';
import { fx } from '../../test/fixtures';
import { addMonths, diffDays } from '../dates';
import { rateFor, cppFor, type ValuationCtx } from '../earn';
import { annualRewardUsd, bonusStatus, planSpend, portfolioRows, rankAddNext, rankForTrip, TRIP_MODES } from './planner';

const ctx: ValuationCtx = { currencies: fx.currencies };
const today = '2026-12-06';
const card = (id: string) => fx.cards.find(c => c.id === id)!;

describe('planner', () => {
  it('applies caps annually', () => {
    const r = rateFor(card('amex-gold'), 'dining', today, ctx);
    expect(annualRewardUsd(r, 12000)).toBeCloseTo(720, 0); // 4x * 1.5c
  });
  it('rotating bonus only counts one quarter', () => {
    const r = rateFor(card('discover-it'), 'groceries', today, ctx);
    expect(annualRewardUsd(r, 4000)).toBeCloseTo(50 + 30, 5); // 1000@5% + 3000@1%
  });
  it('plan changes with spend and nets fees/credits', () => {
    const own = [card('amex-gold'), card('discover-it')];
    const a = planSpend(own, { dining: 100 }, today, ctx, 70);
    const b = planSpend(own, { dining: 500 }, today, ctx, 70);
    expect(b.gross).toBeGreaterThan(a.gross);
    expect(a.rows[0].card.id).toBe('amex-gold');
    expect(a.net).toBeCloseTo(a.gross + a.credits - a.fees, 5);
    expect(planSpend(own, { dining: 100 }, today, ctx, 0).credits).toBe(0);
  });
  it('add-next excludes owned and ranks by marginal', () => {
    const own = [card('discover-it')];
    const r = rankAddNext(fx.cards, own, { dining: 500, groceries: 600 }, today, ctx, 70, c => cppFor(c, ctx));
    expect(r.find(x => x.card.id === 'discover-it')).toBeUndefined();
    expect(r.length).toBeGreaterThan(3);
    const sorted = [...r].sort((a, b) => b.marginal - a.marginal);
    expect(sorted[0].marginal).toBeGreaterThanOrEqual(sorted[1].marginal);
  });
  it('trip foreign mode filters to 0% fee', () => {
    const mode = TRIP_MODES.find(m => m.foreign)!;
    expect(rankForTrip(fx.cards, mode, today, ctx).every(p => p.card.foreignTxFeePct === 0)).toBe(true);
  });
  it('portfolio and bonus', () => {
    const rows = portfolioRows(fx.currencies, { [fx.currencies[0].id]: 10000 });
    expect(rows[0].low).toBeLessThanOrEqual(rows[0].high);
    const s = bonusStatus('2026-12-01', 3, 4000, 1000, today, addMonths, diffDays);
    expect(s.deadline).toBe('2027-03-01'); expect(s.remaining).toBe(3000); expect(s.perDay).toBeCloseTo(3000 / s.daysLeft);
  });
});
