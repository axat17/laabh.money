import type { IcsEvent } from '../ics';
import type { YMD } from '../dates';
import { nextOccurrence } from './calc';
import type { DueState } from './types';

/** One monthly repeating event per card with a due day. Days 29-31 repeat on that day, or the last day of shorter months. */
export function dueEvents(state: DueState, cards: { id: string; name: string }[], today: YMD): IcsEvent[] {
  return cards.flatMap(c => {
    const day = state.cards[c.id]?.dueDay;
    if (!day) return [];
    const rrule = day >= 29 ? `FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: 31 - day + 1 }, (_, i) => day + i).join(',')},-1;BYSETPOS=1` : 'FREQ=MONTHLY';
    return [{ uid: `due-${c.id}`, date: nextOccurrence(day, today), rrule, summary: `${c.name} payment due`, description: 'Pay your card on time. Set up by PerkPilot on this device.' }];
  });
}
