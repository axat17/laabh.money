import { useCallback, useMemo, useState } from 'react';
import { List, ListButton, ListIcon, ListItem, ListText, SearchPick, Stack, Text } from '../ui';
import { AddIcon, CheckIcon } from '../ui/icons';
import { ToggleChip, useToast } from './common';
import { CardLogo } from './CardLogo';
import { TellUs } from './Feedback';
import { useData } from '../lib/data';
import { shortName } from '../lib/plain';
import type { Card as CardT } from '../lib/schema';
import { searchCards } from '../lib/search';
import { useWallet } from '../lib/useWallet';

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
  return useCallback((c: CardT) => {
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

/** "Which cards do you have?": a search box with a pick-list over all cards. Enter adds the first match; picking toggles. */
export function CardSearch({ label = 'Which cards do you have?' }: { label?: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [text, setText] = useState('');
  const found = useMemo(() => (text.trim() ? searchCards(cards, text).slice(0, 40) : []), [cards, text]);
  return (
    <SearchPick<CardT> id="card-search" label={label} placeholder="Like Amex Gold" helperText="Type a name, then tap your card." value={text} onChange={setText} found={found} keyOf={c => c.id} listLabel="Matching cards"
      onPick={c => { setText(''); toggle(c); }} none="No card with that name. Try the bank name, like “Chase”."
      row={c => <><ListIcon><CardLogo card={c} /></ListIcon><ListText primary={c.name} secondary={c.issuer} bold /><span slot="end">{wallet.cardIds.includes(c.id) ? <CheckIcon color="success" size={22} /> : <AddIcon color="primary" size={22} />}</span></>} />
  );
}

/** Popular cards with bank filter chips. Tapping one adds it (or removes it again). */
export function PopularCards() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [bank, setBank] = useState<string | null>(null);
  const grid = useMemo(() => {
    if (bank === null) return POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is CardT => !!c);
    return cards.filter(c => bank === '' ? !KNOWN.includes(c.issuer) : c.issuer === bank);
  }, [cards, bank]);
  return (
    <Stack component="section" aria-label="Popular cards" spacing={1.5}>
      <div>
        <Text variant="h2" component="h2">{bank === null ? 'Popular cards' : `${BANKS.find(b => b[1] === bank)?.[0]} cards`}</Text>
        <Text color="secondary">Tap the ones you have.</Text>
      </div>
      <Stack direction="row" role="group" aria-label="Show cards from a bank" spacing={1} style={{ flexWrap: 'wrap' }}>
        <ToggleChip on={bank === null} onClick={() => setBank(null)}>Popular</ToggleChip>
        {BANKS.map(([l, issuer]) => <ToggleChip key={l} on={bank === issuer} onClick={() => setBank(issuer)}>{l}</ToggleChip>)}
      </Stack>
      <List inset aria-label="Cards to pick from">
        {grid.map((c, i) => {
          const on = wallet.cardIds.includes(c.id);
          return (
            <ListItem key={c.id} flush divider={i < grid.length - 1}>
              <ListButton onClick={() => toggle(c)} aria-pressed={on}>
                <ListIcon><CardLogo card={c} /></ListIcon><ListText primary={shortName(c)} />
                <span slot="end">{on ? <CheckIcon color="success" size={24} /> : <AddIcon color="primary" size={24} />}</span>
              </ListButton>
            </ListItem>
          );
        })}
      </List>
    </Stack>
  );
}

/** Search + popular cards + bank chips (used on the first visit and on "Add cards"). */
export function CardChooser() {
  return (
    <Stack spacing={2}>
      <CardSearch />
      <PopularCards />
      <Text color="secondary"><TellUs kind="missing-card" context="add cards">Can’t find your card? Tell us</TellUs></Text>
    </Stack>
  );
}
