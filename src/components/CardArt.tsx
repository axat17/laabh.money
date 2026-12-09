// A flat card tile (teal / sand / copper) with the bank and card name. Decorative (aria-hidden): always put the name in text nearby.
import type { CSSProperties } from 'react';
import { cardTile } from '../lib/cardStyles';
import { issuerShort, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';

type ArtCard = Pick<Card, 'id' | 'issuer' | 'name' | 'imageHue' | 'network'>;
/** "Amex Gold" becomes "Gold" (the bank is printed separately). */
export const artName = (card: Pick<Card, 'name' | 'issuer'>) => {
  const n = shortName(card), bank = issuerShort(card.issuer) + ' ';
  return n.startsWith(bank) && /^[A-Z0-9]/.test(n.slice(bank.length)) ? n.slice(bank.length) : n;
};

/** size sm: a 44x28 chip with the bank's first letter. fluid: fills its box (credit-card shape). */
export function CardArt({ card, size = 'fluid' }: { card: ArtCard; size?: 'sm' | 'fluid' }) {
  const t = cardTile(card);
  const base: CSSProperties = { background: t.bg, color: t.fg, border: `1px solid ${t.border}`, borderRadius: 6, flex: 'none', overflow: 'hidden' };
  if (size === 'sm') return <span aria-hidden="true" style={{ ...base, width: 44, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{issuerShort(card.issuer).slice(0, 1)}</span>;
  return (
    <span aria-hidden="true" style={{ ...base, width: '100%', aspectRatio: '1.586', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '8% 8%', fontSize: 12, lineHeight: 1.25, borderRadius: 8 }}>
      <span style={{ opacity: .85 }}>{issuerShort(card.issuer)}</span>
      <strong style={{ fontSize: 14 }}>{artName(card)}</strong>
    </span>
  );
}
