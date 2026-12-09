// Benefit usage tracker: what the person actually used (from the "I used it" log) vs what their cards offer.
import type { Benefit, Card } from '../schema';
import { moneyLeft, usedKey } from '../benefits';
import { addMonths, fmt, type YMD } from '../dates';
import type { WalletState } from '../store';

type W = Pick<WalletState, 'cardIds' | 'openDates' | 'used' | 'usage'>;

export interface UsedEntry { key: string; cardId: string; benefitId: string; valueUsd: number; date: YMD | null; dated: boolean }

/** First day of the window a period key stands for ("2026-Q2" -> 2026-04-01). null for one-time credits. */
export function keyStartDate(periodKey: string): YMD | null {
  let m = /^(\d{4})-(\d{2})$/.exec(periodKey); if (m) return fmt(+m[1], +m[2], 1);
  m = /^(\d{4})-Q([1-4])$/.exec(periodKey); if (m) return fmt(+m[1], (+m[2] - 1) * 3 + 1, 1);
  m = /^(\d{4})-H([12])$/.exec(periodKey); if (m) return fmt(+m[1], m[2] === '1' ? 1 : 7, 1);
  m = /^(\d{4})$/.exec(periodKey); if (m) return fmt(+m[1], 1, 1);
  m = /^anniv-(\d{4}-\d{2}-\d{2})$/.exec(periodKey); if (m) return m[1];
  m = /^(\d{4})-(\d{4})$/.exec(periodKey); if (m) return fmt(+m[1], 1, 1);
  return null;
}
const faceValue = (b: Benefit) => b.period === 'multiyear' ? b.valueUsd / 4 : b.valueUsd;

/** Every ticked credit with its value and day. Ticks made before v5 have no logged day: we use the start of that period. */
export function usedEntries(cards: Card[], wallet: Pick<WalletState, 'used' | 'usage'>): UsedEntry[] {
  const out: UsedEntry[] = [];
  for (const key of Object.keys(wallet.used)) {
    const [cardId, benefitId, periodKey] = key.split('|');
    const card = cards.find(c => c.id === cardId);
    const b = card?.benefits.find(x => x.id === benefitId);
    const logged = wallet.usage[key];
    if (!logged && !b) continue;
    out.push({
      key, cardId, benefitId, valueUsd: logged ? logged.valueUsd : faceValue(b!),
      date: logged ? logged.date : keyStartDate(periodKey ?? ''), dated: !!logged,
    });
  }
  return out;
}

export const inYear = (e: UsedEntry, year: number) => !!e.date && e.date.startsWith(`${year}-`);
export const inMonth = (e: UsedEntry, year: number, month: number) => !!e.date && e.date.startsWith(`${year}-${String(month).padStart(2, '0')}`);

export interface UsageTotals { used: number; total: number; pct: number }
const totals = (used: number, total: number): UsageTotals => ({ used, total, pct: total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0 });

/** "You used $410 of $1,200" for the year, across all cards or for one card. Same yearly total as the Free money page. */
export function yearUsage(cards: Card[], wallet: W, today: YMD, cardId?: string): UsageTotals {
  const w = cardId ? { ...wallet, cardIds: wallet.cardIds.filter(id => id === cardId) } : wallet;
  const l = moneyLeft(cards, w, today);
  return totals(l.used, l.used + l.remaining + l.missed + l.pendingOpenDate);
}

/** Credits no card of the wallet has ever had ticked: id -> true. Used by "More you can get". */
export function everUsed(wallet: Pick<WalletState, 'used' | 'usage'>): Set<string> {
  const s = new Set<string>();
  for (const k of [...Object.keys(wallet.used), ...Object.keys(wallet.usage)]) { const [c, b] = k.split('|'); s.add(`${c}|${b}`); }
  return s;
}

export { usedKey, addMonths };
