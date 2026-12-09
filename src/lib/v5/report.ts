// Monthly & yearly report (estimated): credits used vs left, rewards from the spend profile, fees paid -> net value, top cards.
import type { Card } from '../schema';
import { moneyLeft } from '../benefits';
import type { ValuationCtx } from '../earn';
import { diffDays, parseYMD, type YMD } from '../dates';
import { annualValue } from '../periods';
import { planSpend, type SpendProfile } from '../tools/planner';
import type { WalletState } from '../store';
import { inMonth, inYear, usedEntries } from './usage';

export type ReportPeriod = { kind: 'year'; year: number } | { kind: 'month'; year: number; month: number };
export interface TopCard { card: Card; value: number; rewards: number; credits: number; fee: number }
export interface Report {
  period: ReportPeriod; creditsUsed: number; creditsLeft: number; rewards: number; fees: number; net: number; topCards: TopCard[];
  /** true when the spending is the "typical family" guess. */ spendIsDefault: boolean;
}
export interface ReportOpts { owned: Card[]; wallet: Pick<WalletState, 'cardIds' | 'openDates' | 'used' | 'usage'>; spend: SpendProfile; spendIsDefault: boolean; today: YMD; ctx: ValuationCtx; creditPct: number; period: ReportPeriod }

/** Yearly fee we expect you to pay in a year: 0 while a first-year waiver is running. */
export function feeForYear(card: Card, openDate: YMD | undefined, today: YMD): number {
  if (card.firstYearAnnualFeeWaived && openDate && diffDays(openDate, today) >= 0 && diffDays(openDate, today) < 365) return 0;
  return card.annualFeeUsd;
}

export function buildReport(o: ReportOpts): Report {
  const { owned, today, period } = o;
  const divisor = period.kind === 'month' ? 12 : 1;
  const entries = usedEntries(owned, o.wallet).filter(e => period.kind === 'year' ? inYear(e, period.year) : inMonth(e, period.year, period.month));
  const plan = planSpend(owned, o.spend, today, o.ctx, o.creditPct);
  const perCardRewards = new Map<string, number>();
  for (const r of plan.rows) perCardRewards.set(r.card.id, (perCardRewards.get(r.card.id) ?? 0) + r.annual / divisor);
  const feeOf = (c: Card) => feeForYear(c, o.wallet.openDates[c.id], today) / divisor;

  // "left": what can still be used. Year view = rest of this calendar year; month view = credits that end in this month and aren't ticked.
  let creditsLeft: number;
  if (period.kind === 'year') creditsLeft = moneyLeft(owned, o.wallet, today).remaining;
  else {
    const mm = String(period.month).padStart(2, '0');
    creditsLeft = 0;
    for (const c of owned) for (const b of c.benefits) {
      if (b.period !== 'monthly' || !(b.valueUsd > 0)) continue;
      const key = `${c.id}|${b.id}|${period.year}-${mm}`;
      if (!o.wallet.used[key] && `${period.year}-${mm}` >= today.slice(0, 7)) creditsLeft += b.valueUsd;
    }
  }
  const creditsUsed = entries.reduce((s, e) => s + e.valueUsd, 0);
  const rewards = plan.gross / divisor;
  const fees = owned.reduce((s, c) => s + feeOf(c), 0);
  const topCards = owned.map<TopCard>(c => {
    const credits = entries.filter(e => e.cardId === c.id).reduce((s, e) => s + e.valueUsd, 0);
    const rw = perCardRewards.get(c.id) ?? 0, fee = feeOf(c);
    return { card: c, rewards: rw, credits, fee, value: rw + credits - fee };
  }).sort((a, b) => b.value - a.value || a.card.name.localeCompare(b.card.name)).slice(0, 3);
  return { period, creditsUsed, creditsLeft, rewards, fees, net: creditsUsed + rewards - fees, topCards, spendIsDefault: o.spendIsDefault };
}

export const periodLabel = (p: ReportPeriod) => p.kind === 'year' ? String(p.year) : new Date(p.year, p.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
export const currentMonth = (today: YMD): ReportPeriod => { const [year, month] = parseYMD(today); return { kind: 'month', year, month }; };
export { annualValue };
