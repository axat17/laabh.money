import { useMemo, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { ButtonLink } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { useData } from '../lib/data';
import type { ValuationCtx } from '../lib/earn';
import { money100 } from '../lib/plain';
import type { Card } from '../lib/schema';
import { usePageTitle } from '../lib/usePageTitle';
import { useWallet } from '../lib/useWallet';

/** Every page starts with this: big title + one line "What is this?" in plain words. Also sets the tab title.
 *  (`emoji` is ignored since v3 — the shell carries icons; kept so older pages compile.) */
export function PageIntro({ title, what, children }: { emoji?: string; title: string; what: ReactNode; children?: ReactNode }) {
  usePageTitle(title);
  return (
    <header className="page-intro">
      <h1>{title}</h1>
      <p className="what">{what}</p>
      {children}
    </header>
  );
}

/** "$6 back for every $100" with the dollar amount emphasised. */
export function MoneyPer100({ value, short = false }: { value: number; short?: boolean }) {
  return <span><span className="money">{money100(value)}</span>{short ? ' per $100' : ' back for every $100'}</span>;
}

/** Empty state used when a page needs cards first. */
export function NoCardsYet({ why = 'Add your cards first so we can help.' }: { why?: string }) {
  return (
    <EmptyState art="cards" title="No cards yet" role="status" className="ui-surface pad-md"
      action={<ButtonLink to="/" size="lg" icon={<Plus />}>Add my cards</ButtonLink>}>
      <p>{why}</p>
    </EmptyState>
  );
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
