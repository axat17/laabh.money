import { List, ListButton, ListIcon, ListItem, ListText, Text } from '../ui';
import { guessKind, isSameStore, PLACE_KINDS, placeLink, placeName } from '../lib/place';
import type { Merchant } from '../lib/schema';
import { norm } from '../lib/search';
import { categoryIcon } from './icons';

/** Under a store search: makes a name we don't have work too. One tap on what kind of place it is gives the answer. */
export function AnyPlace({ typed, found }: { typed: string; found: Merchant[] }) {
  if (norm(typed).length < 2 || found.some(m => norm(m.name) === norm(typed))) return null;
  const guess = guessKind(typed), name = placeName(typed);
  // The likely kind goes first. When the list above already has real matches, one line is enough.
  const kinds = [...PLACE_KINDS].sort((a, b) => Number(b.id === guess) - Number(a.id === guess)).slice(0, found.some(m => isSameStore(m, typed)) ? 1 : undefined);
  return (
    <div data-testid="any-place" style={{ marginTop: 16 }}>
      <Text variant="body2" color="secondary" style={{ padding: '0 16px 8px' }}>{found.length ? `Not on this list? Tell us what “${name}” is.` : `What is “${name}”? Tap one and we’ll pick your best card.`}</Text>
      <List inset aria-label={`What is ${name}?`}>
        {kinds.map((k, i) => {
          const Icon = categoryIcon(k.id);
          return <ListItem key={k.id} flush divider={i < kinds.length - 1}><ListButton to={placeLink(typed, k.id)}><ListIcon><Icon color="primary" /></ListIcon><ListText primary={k.label} bold={k.id === guess} /></ListButton></ListItem>;
        })}
      </List>
    </div>
  );
}
