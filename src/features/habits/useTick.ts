import { useCallback } from 'react';
import { useToast } from '../../components/common';
import type { BenefitInstance } from '../../lib/benefits';
import { useData } from '../../lib/data';
import { usd } from '../../lib/format';
import { crossed, moneyStepText, totalUsed } from '../../lib/habits/habits';
import { moneyTitle } from '../../lib/plain';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { yearUsage } from '../../lib/v5/usage';

/** What one tick of this free money is worth. */
export const tickValue = (i: BenefitInstance) => (i.benefit.period === 'multiyear' ? i.benefit.valueUsd / 4 : i.benefit.valueUsd);

/** "I used it", the same everywhere: remembers the day and value, says the running total (or a milestone), offers Undo. */
export function useTick() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const toast = useToast();
  return useCallback((i: BenefitInstance, quiet = false) => {
    if (!i.usedKey) return;
    const key = i.usedKey, entry = { date: today, valueUsd: tickValue(i) };
    const before = totalUsed(cards, wallet), year = yearUsage(cards, wallet, today).used;
    actions.toggleUsedWith(key, entry);
    if (i.used || quiet) return;
    const step = crossed(before, before + entry.valueUsd);
    toast({
      tone: 'success', action: { label: 'Undo', onClick: () => actions.toggleUsedWith(key, entry) },
      text: `Nice! ${moneyTitle(i.benefit)} ticked off. ${step ? `New milestone: ${moneyStepText(step)}.` : `That’s ${usd(Math.round(year + entry.valueUsd))} this year.`}`,
    });
  }, [cards, wallet, today, actions, toast]);
}
