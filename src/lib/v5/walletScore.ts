// Wallet score: 0-100 with a plain-words breakdown. Friendly by design: it says what's going well and 3 ways to do a little better.
import type { Card } from '../schema';
import { moneyLeft } from '../benefits';
import { rateFor, type ValuationCtx } from '../earn';
import { annualValue } from '../periods';
import { planSpend, type SpendProfile } from '../tools/planner';
import { tileFor } from '../plain';
import type { YMD } from '../dates';
import type { WalletState } from '../store';

export interface ScorePart { id: 'credits' | 'coverage' | 'fees'; label: string; value: number; weight: number; applies: boolean; words: string }
export interface Improvement { id: string; text: string; to: string }
export interface WalletScore { score: number; band: string; summary: string; parts: ScorePart[]; improvements: Improvement[] }
export interface ScoreOpts { owned: Card[]; wallet: Pick<WalletState, 'cardIds' | 'openDates' | 'used' | 'usage' | 'spendProfile'>; spend: SpendProfile; spendIsDefault: boolean; today: YMD; ctx: ValuationCtx; creditPct: number }

export const W = { credits: 40, coverage: 35, fees: 25 } as const;
export const bandFor = (s: number) => s >= 85 ? 'Great shape' : s >= 65 ? 'Doing well' : s >= 40 ? 'Room to grow' : 'Just getting started';
const pct = (v: number) => `${Math.round(v * 100)}%`;
const GOOD_CENTS = 3; // 3¢ back per $1 on a thing = full marks for that thing

export function walletScore(o: ScoreOpts): WalletScore | null {
  const { owned, today, ctx } = o;
  if (!owned.length) return null;
  const left = moneyLeft(owned, { ...o.wallet, cardIds: owned.map(c => c.id) }, today);
  const creditFace = owned.reduce((s, c) => s + c.benefits.reduce((x, b) => x + annualValue(b), 0), 0);
  const decided = left.used + left.missed;

  // credits used share (only over credits whose time is up, so a new year never looks bad)
  const credApplies = creditFace > 0;
  const credValue = decided > 0 ? left.used / decided : left.used > 0 ? 1 : 0.6;
  const credWords = !credApplies ? 'Your cards don’t have free money like this, so nothing to use here.'
    : decided > 0 ? `You used about ${pct(credValue)} of the free money that has come up so far this year.`
    : 'It’s still early. Tick off free money when you use it and this part grows.';

  // category coverage, weighted by what you spend
  const rows = Object.entries(o.spend).filter(([, v]) => v > 0);
  const totalSpend = rows.reduce((s, [, v]) => s + v, 0);
  let cov = 0;
  const weak: { cat: string; v: number; weight: number }[] = [];
  for (const [cat, v] of rows) {
    const best = Math.max(...owned.map(c => rateFor(c, cat as never, today, ctx).centsPerDollar));
    const part = Math.min(1, best / GOOD_CENTS);
    cov += (v / totalSpend) * part;
    weak.push({ cat, v, weight: (v / totalSpend) * (1 - part) });
  }
  const covWords = o.spendIsDefault ? `For a typical family’s spending, your cards cover about ${pct(cov)} of what they could.` : `For what you told us you spend, your cards cover about ${pct(cov)} of what they could.`;

  // fees covered by credits + rewards
  const plan = planSpend(owned, o.spend, today, ctx, o.creditPct);
  const fees = plan.fees;
  const feeValue = fees > 0 ? Math.min(1, (plan.credits + plan.gross) / fees) : 1;
  const feeWords = fees > 0 ? `Your cards’ yearly fees add up to $${Math.round(fees).toLocaleString('en-US')}. Free money you use plus what you earn is about $${Math.round(plan.credits + plan.gross).toLocaleString('en-US')}.` : 'None of your cards has a yearly fee.';

  const parts: ScorePart[] = [
    { id: 'credits', label: 'Free money you use', value: credValue, weight: W.credits, applies: credApplies, words: credWords },
    { id: 'coverage', label: 'Right card for each thing', value: cov, weight: W.coverage, applies: rows.length > 0, words: covWords },
    { id: 'fees', label: 'Yearly fees paid back', value: feeValue, weight: W.fees, applies: true, words: feeWords },
  ];
  const act = parts.filter(p => p.applies);
  const wsum = act.reduce((s, p) => s + p.weight, 0);
  const score = Math.max(0, Math.min(100, Math.round(act.reduce((s, p) => s + p.value * p.weight, 0) / wsum * 100)));

  const imp: Improvement[] = [];
  if (left.remaining > 0) imp.push({ id: 'credits', text: `Use the $${Math.round(left.remaining).toLocaleString('en-US')} of free money still waiting this year, and tick it off.`, to: '/free-money' });
  const w = weak.sort((a, b) => b.weight - a.weight)[0];
  if (w && w.weight > 0.03) { const l = tileFor(w.cat)?.label ?? w.cat; imp.push({ id: 'coverage', text: `${l} is where another card could help most. See which card to get next.`, to: '/add-next' }); }
  if (fees > 0 && feeValue < 1) imp.push({ id: 'fees', text: 'Check which of your cards is worth its yearly fee.', to: '/worth-it' });
  if (o.spendIsDefault) imp.push({ id: 'spend', text: 'Tell us what you spend each month so this score fits you.', to: '/planner' });
  if (owned.some(c => c.benefits.some(b => b.resetBasis === 'anniversary') && !o.wallet.openDates[c.id])) imp.push({ id: 'dates', text: 'Add the month you got each card so we can track its yearly free money.', to: '/free-money' });
  imp.push({ id: 'more', text: 'See what else your cards can give you.', to: '/more-to-get' }, { id: 'remind', text: 'Add reminders to your calendar so nothing runs out.', to: '/free-money' }, { id: 'subs', text: 'Pay for your subscriptions with the right card.', to: '/subscriptions' });
  const improvements = imp.slice(0, 3);

  const best = [...act].sort((a, b) => b.value - a.value)[0];
  const summary = score >= 65 ? `Nice work. Your strongest part is “${best.label.toLowerCase()}”.` : 'Every card you add and every bit of free money you tick off moves this up. Here’s where to start.';
  return { score, band: bandFor(score), summary, parts, improvements };
}
