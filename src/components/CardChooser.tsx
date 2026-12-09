import { useCallback, useId, useMemo, useState } from 'react';
import { Button } from 'antd';
import { Check, Plus } from 'lucide-react';
import { TellUs } from './Feedback';
import { useData } from '../lib/data';
import { shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { searchCards } from '../lib/search';
import { useWallet } from '../lib/useWallet';
import { CardArt } from '../ui/CardArt';
import { SearchCombobox } from '../kit/SearchCombobox';
import { useToast } from '../kit/toast';

export const POPULAR_IDS = [
  'amex-gold', 'amex-platinum', 'chase-sapphire-preferred', 'chase-freedom-unlimited', 'chase-sapphire-reserve', 'chase-freedom-flex',
  'capital-one-venture-x', 'capital-one-savorone', 'citi-double-cash', 'discover-it-cash-back', 'wells-fargo-active-cash', 'apple-card',
];
export const BANKS = [['Amex', 'American Express'], ['Chase', 'Chase'], ['Capital One', 'Capital One'], ['Citi', 'Citi'], ['Discover', 'Discover'], ['Wells Fargo', 'Wells Fargo'], ['Bank of America', 'Bank of America'], ['Other', '']] as const;
const KNOWN = BANKS.map(b => b[1]).filter(Boolean) as string[];

/** Add/remove a card with a toast + Undo. */
export function useToggleCard() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  return useCallback((c: Card) => {
    if (wallet.cardIds.includes(c.id)) {
      const before = wallet;
      actions.removeCard(c.id);
      toast({ text: `Removed ${shortName(c)}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
    } else {
      actions.addCard(c.id);
      toast({ text: `Added ${shortName(c)}`, tone: 'success', action: { label: 'Undo', onClick: () => actions.removeCard(c.id) } });
    }
  }, [wallet, actions, toast]);
}

/** "Which cards do you have?" search with card pictures (all 140+ cards, virtual list). Enter adds the first match; tapping toggles. */
export function CardSearch({ label = 'Which cards do you have?', hideLabel = false }: { label?: string; hideLabel?: boolean }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const owned = useCallback((c: Card) => wallet.cardIds.includes(c.id), [wallet.cardIds]);
  const search = useCallback((q: string) => searchCards(cards, q), [cards]);
  return (
    <SearchCombobox<Card>
      label={label} hideLabel={hideLabel} labelClassName="pp-field-label is-big" placeholder="Type a card, like Amex Gold"
      hint="Pick from the list as you type. Press Enter to add the first one."
      search={search} getKey={c => c.id} getText={c => `${c.name}, ${c.issuer}`} listLabel="Matching cards" isSelected={owned} stayOpen
      emptyText="No card with that name. Try the bank name, like “Chase”." countText={n => (n === 1 ? '1 card found' : `${n} cards found`)}
      onSelect={(c, how) => { if (how === 'keyboard' && owned(c)) return; toggle(c); }}
      renderOption={(c, { selected }) => <>
        <CardArt card={c} size="sm" />
        <span className="grow"><strong className="opt-name">{c.name}</strong><span className="opt-sub">{c.issuer}</span></span>
        <span className={selected ? 'opt-state is-on' : 'opt-state'}>{selected ? <><Check size={16} aria-hidden="true" />Added</> : <><Plus size={16} aria-hidden="true" />Add</>}</span>
      </>}
    />
  );
}

/** Bank filter chips (aria-pressed buttons in a row that scrolls sideways on phones). */
export function BankChips({ value, onChange, allLabel = 'Popular' }: { value: string | null; onChange: (v: string | null) => void; allLabel?: string }) {
  return (
    <div className="pp-chips" role="group" aria-label="Show cards from a bank">
      <Button className="pp-chipbtn" aria-pressed={value === null} onClick={() => onChange(null)}>{allLabel}</Button>
      {BANKS.map(([label, issuer]) => <Button key={label} className="pp-chipbtn" aria-pressed={value === issuer} onClick={() => onChange(issuer)}>{label}</Button>)}
    </div>
  );
}

/** Popular card pictures with bank filter chips. Tapping a picture adds it (or removes it again). */
export function PopularCards() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [bank, setBank] = useState<string | null>(null);
  const id = useId();
  const grid = useMemo(() => {
    if (bank === null) return POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is Card => !!c);
    return cards.filter(c => bank === '' ? !KNOWN.includes(c.issuer) : c.issuer === bank);
  }, [cards, bank]);
  const owned = (c: Card) => wallet.cardIds.includes(c.id);
  return (
    <section aria-labelledby={id} className="pp-popular">
      <div className="pp-section-head">
        <h2 id={id} className="pp-h2">{bank === null ? 'Popular cards' : `${BANKS.find(b => b[1] === bank)?.[0]} cards`}</h2>
        <p className="pp-section-sub">Tap the ones you have.</p>
      </div>
      <BankChips value={bank} onChange={setBank} />
      <div className="pp-art-grid">
        {grid.map(c => (
          <button key={c.id} type="button" className="pp-art-pick" aria-pressed={owned(c)} onClick={() => toggle(c)}>
            <span className="pp-art-pick-art"><CardArt card={c} />{owned(c) && <span className="pick-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}</span>
            <span className="pick-name">{shortName(c)}</span>{shortName(c) !== c.name && <span className="sr-only"> ({c.name})</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Search + popular pictures + bank chips (used on the first visit and on "Add cards"). */
export function CardChooser() {
  return (
    <div className="pp-stack-lg">
      <div className="pp-panel pad-md"><CardSearch /></div>
      <PopularCards />
      <p className="pp-small"><TellUs kind="missing-card" context="add cards">Can’t find your card? Tell us</TellUs></p>
    </div>
  );
}
