import { useMemo } from 'react';
import AddIcon from '@mui/icons-material/Add';
import { LinkButton, EmptyState } from './common';
import { useData } from '../lib/data';
import type { ValuationCtx } from '../lib/earn';
import type { Card } from '../lib/schema';
import { useWallet } from '../lib/useWallet';

/** Empty state used when a page needs cards first. */
export function NoCardsYet({ why = 'Add your cards first so we can help.' }: { why?: string }) {
  return <EmptyState title="No cards yet" role="status" action={<LinkButton to="/" startIcon={<AddIcon />}>Add my cards</LinkButton>}>{why}</EmptyState>;
}

/** The user's cards (objects) in the order they added them. */
export function useOwnedCards(): Card[] {
  const { cards } = useData();
  const { wallet } = useWallet();
  return useMemo(() => wallet.cardIds.map(id => cards.find(c => c.id === id)).filter((c): c is Card => !!c), [cards, wallet.cardIds]);
}

/** Valuation settings for earn.ts ranking (always ranks by dollar value). */
export function useValuationCtx(): ValuationCtx {
  const { currencies } = useData();
  const { wallet } = useWallet();
  const owned = useOwnedCards();
  const s = wallet.settings;
  const paired = useMemo(() => [...new Set(owned.filter(c => c.rewardType !== 'cashback').map(c => c.currencyId))], [owned]);
  return useMemo(() => ({ currencies, valuation: s.valuation, cppOverrides: s.cppOverrides, mode: 'value', pairedCurrencies: paired }), [currencies, s.valuation, s.cppOverrides, paired]);
}
