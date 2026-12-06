import type { Benefit, Card } from './schema';
import { diffDays, type YMD } from './dates';
import { annualValue, windowFor, windowsBetween, type PeriodWindow } from './periods';
import type { WalletState } from './store';

export const EXPIRING_SOON_DAYS = 14;
export const usedKey = (cardId: string, benefitId: string, periodKey: string) => `${cardId}|${benefitId}|${periodKey}`;

export interface BenefitInstance {
  card: Card; benefit: Benefit;
  window: PeriodWindow | null;
  /** Last day the credit is usable: min(window end, benefit.expiresOn). null if unknown. */
  endDate: YMD | null;
  usedKey: string | null; used: boolean;
  needsOpenDate: boolean; expired: boolean;
  daysLeft: number | null; expiringSoon: boolean;
}

export function buildInstances(cards: Card[], wallet: Pick<WalletState, 'cardIds' | 'openDates' | 'used'>, today: YMD): BenefitInstance[] {
  const out: BenefitInstance[] = [];
  for (const id of wallet.cardIds) {
    const card = cards.find(c => c.id === id);
    if (!card) continue;
    for (const benefit of card.benefits) {
      const window = windowFor(benefit.period, benefit.resetBasis, today, wallet.openDates[card.id]);
      const needsOpenDate = benefit.resetBasis === 'anniversary' && benefit.period !== 'onetime' && !window;
      let endDate = window ? window.end : null;
      if (benefit.expiresOn && (!endDate || benefit.expiresOn < endDate)) endDate = benefit.expiresOn;
      const expired = !!benefit.expiresOn && benefit.expiresOn < today;
      const key = window ? usedKey(card.id, benefit.id, window.key) : null;
      const daysLeft = endDate && endDate < '9999' ? diffDays(today, endDate) : null;
      out.push({
        card, benefit, window, endDate, usedKey: key, used: !!(key && wallet.used[key]),
        needsOpenDate, expired, daysLeft,
        expiringSoon: !expired && daysLeft !== null && daysLeft <= EXPIRING_SOON_DAYS,
      });
    }
  }
  return out;
}

export interface MoneyLeft { remaining: number; missed: number; used: number; pendingOpenDate: number }
/** "Money left on the table this calendar year": unused credit value still claimable (remaining) and already lapsed (missed). */
export function moneyLeft(cards: Card[], wallet: Pick<WalletState, 'cardIds' | 'openDates' | 'used'>, today: YMD): MoneyLeft {
  const year = Number(today.slice(0, 4));
  const from = `${year}-01-01`, to = `${year}-12-31`;
  const r: MoneyLeft = { remaining: 0, missed: 0, used: 0, pendingOpenDate: 0 };
  for (const id of wallet.cardIds) {
    const card = cards.find(c => c.id === id);
    if (!card) continue;
    for (const b of card.benefits) {
      if (b.period === 'onetime') {
        if (b.expiresOn && b.expiresOn < today) continue;
        if (wallet.used[usedKey(card.id, b.id, 'once')]) r.used += b.valueUsd; else r.remaining += b.valueUsd;
        continue;
      }
      const open = wallet.openDates[card.id];
      if (b.resetBasis === 'anniversary' && !open) { r.pendingOpenDate += annualValue(b); continue; }
      for (const w of windowsBetween(b.period, b.resetBasis, from, to, open)) {
        const end = b.expiresOn && b.expiresOn < w.end ? b.expiresOn : w.end;
        const value = b.period === 'multiyear' ? b.valueUsd / 4 : b.valueUsd;
        if (wallet.used[usedKey(card.id, b.id, w.key)]) r.used += value;
        else if (end >= today) r.remaining += value;
        else r.missed += value;
      }
    }
  }
  return r;
}

export interface CardValue { card: Card; fee: number; benefitValue: number; net: number; coverage: number | null; paysForItself: boolean }
export interface WalletSummary { totalFees: number; totalBenefits: number; net: number; perCard: CardValue[]; currencies: string[] }
export function walletSummary(cards: Card[], cardIds: string[]): WalletSummary {
  const owned = cardIds.map(id => cards.find(c => c.id === id)).filter((c): c is Card => !!c);
  const perCard = owned.map<CardValue>(card => {
    const benefitValue = card.benefits.reduce((s, b) => s + annualValue(b), 0);
    const fee = card.annualFeeUsd;
    return { card, fee, benefitValue, net: benefitValue - fee, coverage: fee > 0 ? benefitValue / fee : null, paysForItself: benefitValue >= fee };
  });
  return {
    totalFees: perCard.reduce((s, c) => s + c.fee, 0),
    totalBenefits: perCard.reduce((s, c) => s + c.benefitValue, 0),
    net: perCard.reduce((s, c) => s + c.net, 0),
    perCard,
    currencies: [...new Set(owned.map(c => c.currency))],
  };
}
