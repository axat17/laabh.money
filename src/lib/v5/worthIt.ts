// "Is my card worth it?": yearly fee vs (credits you use + rewards on your spending - what a plain flat-rate card would give).
import type { Card, CategoryId } from '../schema';
import { rateFor, type ValuationCtx } from '../earn';
import { diffDays, type YMD } from '../dates';
import { annualValue } from '../periods';
import { annualRewardUsd, type SpendProfile } from '../tools/planner';
import type { WalletState } from '../store';
import { inYear, usedEntries } from './usage';

export type WorthVerdict = 'keep' | 'think' | 'cheaper';
export type BreakEven = { kind: 'covered' } | { kind: 'never' } | { kind: 'spend'; usd: number };
export interface WorthIt {
  card: Card;
  /** The regular yearly fee. */ fee: number;
  /** What you pay this year (0 while a first-year waiver applies). */ feeThisYear: number;
  firstYearFree: boolean;
  creditsUsed: number; creditsPossible: number; creditsCounted: number; creditsBasis: 'used' | 'guess' | 'none';
  /** Estimated rewards if all the spending went on this card. */ rewards: number;
  /** What a flat 2% (or 1.5%) card would give on the same spending. */ baseline: number;
  /** rewards - baseline */ extraRewards: number;
  totalSpend: number;
  net: number; verdict: WorthVerdict; breakEven: BreakEven;
}
export interface WorthOpts { spend: SpendProfile; today: YMD; ctx: ValuationCtx; creditPct: number; baselinePct: number; wallet?: Pick<WalletState, 'openDates' | 'used' | 'usage'>; allCards?: Card[] }

export const totalAnnualSpend = (spend: SpendProfile) => Object.values(spend).reduce((s, v) => s + (v > 0 ? v * 12 : 0), 0);

export function rewardsOnProfile(card: Card, spend: SpendProfile, today: YMD, ctx: ValuationCtx): number {
  let sum = 0;
  for (const [cat, monthly] of Object.entries(spend)) if (monthly > 0) sum += annualRewardUsd(rateFor(card, cat as CategoryId, today, ctx), monthly * 12);
  return sum;
}

export function verdictFor(card: Pick<Card, 'annualFeeUsd'>, net: number): WorthVerdict {
  if (card.annualFeeUsd === 0) return 'keep';
  if (net >= 0) return 'keep';
  if (net > -Math.max(40, card.annualFeeUsd * 0.25)) return 'think';
  return 'cheaper';
}

export function breakEvenSpend(fee: number, credits: number, effRate: number, baselinePct: number): BreakEven {
  const need = fee - credits;
  if (need <= 0) return { kind: 'covered' };
  const margin = effRate - baselinePct / 100;
  if (!(margin > 0)) return { kind: 'never' };
  return { kind: 'spend', usd: Math.round(need / margin) };
}

export function evaluateCard(card: Card, o: WorthOpts): WorthIt {
  const open = o.wallet?.openDates[card.id];
  const firstYearFree = card.firstYearAnnualFeeWaived && card.annualFeeUsd > 0 && !!open && diffDays(open, o.today) < 365 && diffDays(open, o.today) >= 0;
  const year = Number(o.today.slice(0, 4));
  const creditsUsed = o.wallet ? usedEntries(o.allCards ?? [card], o.wallet).filter(e => e.cardId === card.id && inYear(e, year)).reduce((s, e) => s + e.valueUsd, 0) : 0;
  const creditsPossible = card.benefits.filter(b => !b.expiresOn || b.expiresOn >= o.today).reduce((s, b) => s + annualValue(b), 0) * (o.creditPct / 100);
  const creditsCounted = Math.max(creditsUsed, creditsPossible);
  const creditsBasis = creditsCounted <= 0 ? 'none' : creditsUsed >= creditsPossible ? 'used' : 'guess';
  const totalSpend = totalAnnualSpend(o.spend);
  const rewards = rewardsOnProfile(card, o.spend, o.today, o.ctx);
  const baseline = totalSpend * (o.baselinePct / 100);
  const extraRewards = rewards - baseline;
  const net = extraRewards + creditsCounted - card.annualFeeUsd;
  const effRate = totalSpend > 0 ? rewards / totalSpend : 0;
  return {
    card, fee: card.annualFeeUsd, feeThisYear: firstYearFree ? 0 : card.annualFeeUsd, firstYearFree,
    creditsUsed, creditsPossible, creditsCounted, creditsBasis, rewards, baseline, extraRewards, totalSpend, net,
    verdict: verdictFor(card, net), breakEven: breakEvenSpend(card.annualFeeUsd, creditsCounted, effRate, o.baselinePct),
  };
}

export const VERDICT_WORDS: Record<WorthVerdict, { head: string; tone: 'yes' | 'maybe' | 'think' }> = {
  keep: { head: 'Keep it', tone: 'yes' }, think: { head: 'Think about it', tone: 'maybe' }, cheaper: { head: 'Look at a cheaper card', tone: 'think' },
};
const d = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
/** One plain sentence under the verdict. */
export function verdictSentence(w: WorthIt): string {
  if (w.fee === 0) return 'It has no yearly fee, so there is nothing to lose by keeping it.';
  if (w.verdict === 'keep') return `You get about ${d(w.net)} more a year than you pay, counting free money you use.`;
  if (w.verdict === 'think') return `It’s close: about ${d(w.net)} behind a plain card with no yearly fee. It works out if you use all the free money.`;
  return `A plain card with no yearly fee would give you about ${d(w.net)} more a year on the same spending.`;
}
