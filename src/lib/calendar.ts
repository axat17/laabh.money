import type { Benefit, Card } from './schema';
import { type YMD } from './dates';
import { usedKey } from './benefits';
import { windowsBetween } from './periods';
import type { WalletState } from './store';

export interface CalEvent { date: YMD; card: Card; benefit: Benefit; periodKey: string; used: boolean }
/** Benefit deadlines (last usable day) falling inside [from, to], sorted by date. Credits needing an open date are skipped. */
export function eventsInRange(cards: Card[], wallet: Pick<WalletState, 'cardIds' | 'openDates' | 'used'>, from: YMD, to: YMD): CalEvent[] {
  const out: CalEvent[] = [];
  for (const id of wallet.cardIds) {
    const card = cards.find(c => c.id === id);
    if (!card) continue;
    for (const b of card.benefits) {
      if (b.period === 'onetime') {
        if (b.expiresOn && b.expiresOn >= from && b.expiresOn <= to) out.push({ date: b.expiresOn, card, benefit: b, periodKey: 'once', used: !!wallet.used[usedKey(card.id, b.id, 'once')] });
        continue;
      }
      if (b.resetBasis === 'anniversary' && !wallet.openDates[card.id]) continue;
      // look back/forward one window so windows ending in range are found
      for (const w of windowsBetween(b.period, b.resetBasis, from, to, wallet.openDates[card.id])) {
        const date = b.expiresOn && b.expiresOn < w.end ? b.expiresOn : w.end;
        if (date >= from && date <= to) out.push({ date, card, benefit: b, periodKey: w.key, used: !!wallet.used[usedKey(card.id, b.id, w.key)] });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.card.name.localeCompare(b.card.name) || a.benefit.name.localeCompare(b.benefit.name));
}
