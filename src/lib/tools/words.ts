// Plain-language helpers for the More tools (docs/UX-SPEC.md: dollars, not jargon).
import type { Card, Currency } from '../schema';
import { PRESETS, type SpendProfile } from './planner';
import { daysInMonth } from '../dates';

/** The "Typical family" spending used when the person hasn't typed anything yet. */
export const DEFAULT_SPEND: SpendProfile = PRESETS.find(p => p.id === 'family')!.spend;
export const hasSpend = (p: SpendProfile) => Object.values(p).some(v => v > 0);
/** Their own spending if they entered any; otherwise the Typical family default. */
export const spendOrDefault = (p: SpendProfile): { spend: SpendProfile; isDefault: boolean } =>
  hasSpend(p) ? { spend: p, isDefault: false } : { spend: DEFAULT_SPEND, isDefault: true };
/** Which preset (if any) exactly matches this spending. */
export function matchingPreset(p: SpendProfile): string | null {
  const clean = (x: SpendProfile) => JSON.stringify(Object.entries(x).filter(([, v]) => v > 0).sort());
  return PRESETS.find(pr => clean(pr.spend) === clean(p))?.id ?? null;
}

/** +/− stepper math: never below 0, rounds to the step. */
export function stepValue(v: number, delta: number, step = Math.abs(delta)): number {
  const n = Math.max(0, (Number.isFinite(v) ? v : 0) + delta);
  return step > 0 ? Math.round(n / step) * step : n;
}
/** Parse a typed number like "1,200" or "$50"; bad input -> 0. */
export function parseAmount(s: string): number {
  const n = parseFloat(String(s).replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const FRIENDLY_POINTS: Record<string, string> = {
  'amex-mr': 'Amex points', 'chase-ur': 'Chase points', 'capital-one': 'Capital One miles', 'citi-thankyou': 'Citi points',
  bilt: 'Bilt points', 'wells-fargo-rewards': 'Wells Fargo points', 'boa-points': 'Bank of America points',
  'us-bank-altitude': 'U.S. Bank points', 'delta-skymiles': 'Delta miles', 'united-mileageplus': 'United miles',
  'american-aadvantage': 'American Airlines miles', 'southwest-rapid-rewards': 'Southwest points', 'marriott-bonvoy': 'Marriott points',
  'hilton-honors': 'Hilton points', hyatt: 'Hyatt points', 'ihg-one': 'IHG points', 'discover-cash': 'Discover cash back', cash: 'Cash back',
};
/** "Amex points" instead of the program name. */
export function pointsName(c: Pick<Currency, 'id' | 'issuer' | 'type'>): string {
  if (FRIENDLY_POINTS[c.id]) return FRIENDLY_POINTS[c.id];
  const bank = c.issuer === 'American Express' ? 'Amex' : c.issuer;
  return `${bank} ${c.type === 'miles' ? 'miles' : c.type === 'cashback' ? 'cash back' : 'points'}`;
}

/** "1,000 Amex points become 1,000 miles" from a ratio like "1:1", "5:4", "1:2". */
export function ratioWords(ratio: string, from: string, partnerType: 'airline' | 'hotel'): string {
  const [a, b] = ratio.split(':').map(Number);
  const unit = partnerType === 'airline' ? 'miles' : 'hotel points';
  if (!(a > 0) || !(b >= 0)) return `${from} move over (${ratio})`;
  const out = Math.round((1000 * b) / a);
  return `1,000 ${from} become ${out.toLocaleString('en-US')} ${unit}`;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Oct – Dec" for a 3-month block. */
export const blockWords = (quarter: number) => `${MON[(quarter - 1) * 3]} – ${MON[quarter * 3 - 1]}`;
export const blockStart = (year: number, q: number) => `${year}-${String((q - 1) * 3 + 1).padStart(2, '0')}-01`;
export const blockEnd = (year: number, q: number) => `${year}-${String(q * 3).padStart(2, '0')}-${daysInMonth(year, q * 3)}`;

/** "60,000 points" / "$200 cash back" for a welcome bonus. */
export function bonusWords(b: NonNullable<Card['signupBonus']>): string {
  return b.unit === 'usd' ? `$${b.amount.toLocaleString('en-US')} cash back` : `${b.amount.toLocaleString('en-US')} ${b.unit}`;
}

/** "about $250 a week" pace text, or null when there's nothing left. */
export function paceWords(remaining: number, daysLeft: number): string | null {
  if (remaining <= 0) return null;
  if (daysLeft <= 7) return `about $${Math.ceil(remaining).toLocaleString('en-US')} this week`;
  const perWeek = (remaining / daysLeft) * 7;
  return `about $${(Math.ceil(perWeek / 5) * 5).toLocaleString('en-US')} a week`;
}

/** Dollars that a number of points is worth at a value in cents per point. */
export const pointsToDollars = (points: number, cents: number) => (points * cents) / 100;
