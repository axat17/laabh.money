import type { CSSProperties } from 'react';
import { cardStyle } from '../lib/cardStyles';
import { issuerShort, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { cx } from './cx';

type ArtCard = Pick<Card, 'id' | 'issuer' | 'name' | 'imageHue' | 'network'>;
export type ArtSize = 'sm' | 'md' | 'lg' | 'fluid';

/** "Amex Gold" → "Gold" (bank is printed separately on the card). */
export const artName = (card: Pick<Card, 'name' | 'issuer'>) => {
  const n = shortName(card), bank = issuerShort(card.issuer) + ' ';
  return n.startsWith(bank) && /^[A-Z0-9]/.test(n.slice(bank.length)) ? n.slice(bank.length) : n;
};

function Chip({ kind }: { kind: 'gold' | 'silver' }) {
  return (
    <svg className={cx('ca-chip', `chip-${kind}`)} viewBox="0 0 40 30" aria-hidden="true">
      <rect x=".5" y=".5" width="39" height="29" rx="5.5" className="chip-body" />
      <path d="M0 10h13m14 0h13M0 20h13m14 0h13M13 0v30m14-30v30M13 10c0 0 3 5 7 5s7-5 7-5M13 20c0 0 3-5 7-5s7 5 7 5" className="chip-lines" fill="none" />
    </svg>
  );
}
function Contactless() {
  return (
    <svg className="ca-nfc" viewBox="0 0 24 24" aria-hidden="true" fill="none" strokeLinecap="round" strokeWidth="2">
      <path d="M8.5 8.6a5 5 0 010 6.8M12 6.3a8.4 8.4 0 010 11.4M15.5 4a11.8 11.8 0 010 16" />
    </svg>
  );
}
function Network({ network }: { network: Card['network'] }) {
  if (network === 'mastercard') return (
    <svg className="ca-net ca-mc" viewBox="0 0 38 24" aria-hidden="true"><circle cx="12" cy="12" r="11" className="mc-a" /><circle cx="26" cy="12" r="11" className="mc-b" /></svg>
  );
  if (network === 'amex') return <span className="ca-net ca-amex">AMEX</span>;
  if (network === 'discover') return <span className="ca-net ca-disc">DISC<i />VER</span>;
  return <span className="ca-net ca-visa">VISA</span>;
}

/**
 * A card picture that reads like a real card: finish, sheen, chip, contactless, bank, card name and network mark.
 * Decorative (aria-hidden) — always put the card's name in text next to it.
 *   size: sm (64px thumbnail) | md (180px) | lg (320px) | fluid (fills its box)
 */
export function CardArt({ card, size, small = false, className }: { card: ArtCard; size?: ArtSize; small?: boolean; className?: string }) {
  const s = cardStyle(card);
  const sz: ArtSize = size ?? (small ? 'sm' : 'fluid');
  return (
    <div className={cx('card-art', sz !== 'fluid' && sz, `finish-${s.finish}`, `ink-${s.ink}`, s.pattern && `pat-${s.pattern}`, className)} style={{ '--art-bg': s.bg } as CSSProperties} aria-hidden="true">
      <span className="ca-face">
        <span className="ca-top"><span className="ca-bank">{issuerShort(card.issuer)}</span><Contactless /></span>
        <Chip kind={s.chip} />
        <span className="ca-bottom"><span className="ca-name">{artName(card)}</span><Network network={card.network} /></span>
      </span>
    </div>
  );
}
