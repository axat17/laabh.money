import { List, ListButton, ListIcon, ListItem, ListText, Text } from '../ui';
import { guessKind, isSameStore, kindOf, PLACE_KINDS, placeLink, placeName } from '../lib/place';
import { placeKey, usePlaces, whereText } from '../lib/places';
import type { Merchant } from '../lib/schema';
import { norm } from '../lib/search';
import { categoryIcon } from './icons';

const KIND_WORD: Record<string, string> = { dining: 'Restaurant', other: 'Store or service' };

/**
 * Under a store search. First, local places with this name from the big US list; then, for a name nobody has, one tap on
 * what kind of place it is gives the answer.
 */
export function AnyPlace({ typed, found }: { typed: string; found: Merchant[] }) {
  const local = usePlaces(typed, found);
  if (norm(typed).length < 2) return null;
  // A store we know by exactly this name is the answer; "Costco Tire Center" and friends would only be noise.
  const sure = found.some(m => [m.name, ...m.aliases].some(n => placeKey(n) === placeKey(typed))), places = sure ? [] : local;
  const guess = guessKind(typed), name = placeName(typed);
  const known = found.some(m => isSameStore(m, typed)) || places.some(p => placeKey(p.name).startsWith(placeKey(typed)));
  const exact = sure || places.some(p => placeKey(p.name) === placeKey(typed));
  // The likely kind goes first. When there are real matches above, one line is enough.
  const kinds = [...PLACE_KINDS].sort((a, b) => Number(b.id === guess) - Number(a.id === guess)).slice(0, known ? 1 : undefined);
  return (
    <>
      {places.length > 0 && (
        <List inset aria-label="Local places" data-testid="places" style={{ marginTop: 16 }}>
          {places.map((p, i) => {
            const Icon = categoryIcon(p.kind), where = whereText(p);
            return <ListItem key={p.name + p.kind} flush divider={i < places.length - 1}><ListButton to={placeLink(p.name, p.kind)}><ListIcon><Icon color="primary" /></ListIcon><ListText primary={p.name} secondary={[KIND_WORD[p.kind] ?? kindOf(p.kind)?.label, where].filter(Boolean).join(', ')} bold /></ListButton></ListItem>;
          })}
        </List>
      )}
      {!exact && (
        <div data-testid="any-place" style={{ marginTop: 16 }}>
          <Text variant="body2" color="secondary" style={{ padding: '0 16px 8px' }}>{found.length || places.length ? `Not on this list? Tell us what “${name}” is.` : `What is “${name}”? Tap one and we’ll pick your best card.`}</Text>
          <List inset aria-label={`What is ${name}?`}>
            {kinds.map((k, i) => {
              const Icon = categoryIcon(k.id);
              return <ListItem key={k.id} flush divider={i < kinds.length - 1}><ListButton to={placeLink(typed, k.id)}><ListIcon><Icon color="primary" /></ListIcon><ListText primary={k.label} bold={k.id === guess} /></ListButton></ListItem>;
            })}
          </List>
        </div>
      )}
    </>
  );
}
