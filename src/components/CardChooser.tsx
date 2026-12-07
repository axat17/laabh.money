import { useCallback, useId, useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { REPO_URL } from '../config';
import { useData } from '../lib/data';
import { shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { searchCards } from '../lib/search';
import { useWallet } from '../lib/useWallet';
import { CardArt } from '../ui/CardArt';
import { FilterChip } from '../ui/Chip';
import { Combobox } from '../ui/Combobox';
import { useToast } from '../ui/Toast';

export const POPULAR_IDS = [
  'amex-gold', 'amex-platinum', 'chase-sapphire-preferred', 'chase-freedom-unlimited', 'chase-sapphire-reserve', 'chase-freedom-flex',
  'capital-one-venture-x', 'capital-one-savorone', 'citi-double-cash', 'discover-it-cash-back', 'wells-fargo-active-cash', 'apple-card',
];
const BANKS = [['Amex', 'American Express'], ['Chase', 'Chase'], ['Capital One', 'Capital One'], ['Citi', 'Citi'], ['Discover', 'Discover'], ['Wells Fargo', 'Wells Fargo'], ['Bank of America', 'Bank of America'], ['Other', '']] as const;
const KNOWN = BANKS.map(b => b[1]).filter(Boolean) as string[];
export const missingCardUrl = `${REPO_URL}/issues/new?labels=missing-card&title=${encodeURIComponent('Missing card: ')}&body=${encodeURIComponent('Which card is missing? (name and bank)\n\n')}`;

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

/** "Which cards do you have?" search (with card pictures). Enter adds the top match; tapping toggles. */
export function CardSearch({ label = 'Which cards do you have?' }: { label?: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [recent, setRecent] = useState<string[]>([]);
  const owned = (c: Card) => wallet.cardIds.includes(c.id);
  const search = useCallback((q: string) => searchCards(cards, q), [cards]);
  const recentCards = useMemo(() => recent.map(id => cards.find(c => c.id === id)).filter((c): c is Card => !!c), [recent, cards]);
  return (
    <Combobox<Card>
      label={label} placeholder="Type a card, like Amex Gold" hint="Results appear below as you type. Tap a card to add it."
      search={search} getKey={c => c.id} listLabel="Matching cards" isSelected={owned}
      emptyText="No card with that name. Try the bank name, like “Chase”."
      recent={recentCards} recentLabel="Picked just now"
      onSelect={(c, how) => { if (how === 'keyboard' && owned(c)) return; toggle(c); setRecent(r => [c.id, ...r.filter(x => x !== c.id)].slice(0, 4)); }}
      renderOption={(c, { selected }) => <>
        <CardArt card={c} size="sm" />
        <span className="grow"><strong className="opt-name">{c.name}</strong><span className="opt-sub">{c.issuer}</span></span>
        <span className={selected ? 'opt-state is-on' : 'opt-state'}>{selected ? <><Check size={16} aria-hidden="true" />Added</> : <><Plus size={16} aria-hidden="true" />Add</>}</span>
      </>}
    />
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
    <section aria-labelledby={id} className="popular">
      <div className="section-title"><h2 id={id}>{bank === null ? 'Popular cards' : `${BANKS.find(b => b[1] === bank)?.[0]} cards`} <span className="muted st-sub">— tap the ones you have</span></h2></div>
      <div className="chips chips-scroll" role="group" aria-label="Show cards from a bank">
        <FilterChip selected={bank === null} onClick={() => setBank(null)}>Popular</FilterChip>
        {BANKS.map(([label, issuer]) => <FilterChip key={label} selected={bank === issuer} onClick={() => setBank(issuer)}>{label}</FilterChip>)}
      </div>
      <div className="art-grid">
        {grid.map(c => (
          <button key={c.id} type="button" className="art-pick art-hover" aria-pressed={owned(c)} onClick={() => toggle(c)}>
            <span className="art-pick-art"><CardArt card={c} />{owned(c) && <span className="pick-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}</span>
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
    <div className="stack-lg">
      <CardSearch />
      <PopularCards />
      <p className="small"><a href={missingCardUrl} target="_blank" rel="noopener noreferrer">Can’t find your card? Tell us</a></p>
    </div>
  );
}
