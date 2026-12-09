// "Which card?" with an amount: what each card gives back, in dollars, on one purchase. Reuses earn.ts rates (points -> cents via cpp).
import type { RateInfo } from '../earn';

/** Parse "250", "$1,250.50" -> number; empty/invalid -> 0. */
export function parseMoney(text: string): number {
  const n = Number(String(text).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? Math.min(n, 1_000_000) : 0;
}

/**
 * Dollars back on a single purchase. A spending limit (cap) is applied to this one purchase
 * (we don't know what you've already spent this period), so only the part under the cap gets the bonus rate.
 * Portal-only rates are never counted (they are not in RateInfo.multiplier).
 */
export function purchaseValueUsd(r: RateInfo, amountUsd: number): number {
  if (!(amountUsd > 0)) return 0;
  let cents: number;
  if (r.cap && amountUsd > r.cap.amountUsd) {
    const after = r.afterCapCents ?? r.card.baseEarn * r.cpp;
    cents = r.cap.amountUsd * r.centsPerDollar + (amountUsd - r.cap.amountUsd) * after;
  } else cents = amountUsd * r.centsPerDollar;
  return Math.round(cents) / 100;
}
export interface PurchaseRow { rate: RateInfo; valueUsd: number; capApplied: boolean }
/** Best first by dollars on this purchase; ties keep the incoming order (the normal ranking). */
export function rankPurchase(rows: RateInfo[], amountUsd: number): PurchaseRow[] {
  return rows
    .map((rate, i) => ({ rate, i, valueUsd: purchaseValueUsd(rate, amountUsd), capApplied: !!rate.cap && amountUsd > rate.cap.amountUsd }))
    .sort((a, b) => b.valueUsd - a.valueUsd || a.i - b.i)
    .map(({ rate, valueUsd, capApplied }) => ({ rate, valueUsd, capApplied }));
}
export const moneyExact = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
