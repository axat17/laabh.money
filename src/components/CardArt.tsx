import type { Card } from '../lib/schema';
import { issuerShort, shortName } from '../lib/plain';

const artName = (card: Pick<Card, 'name' | 'issuer'>) => {
  const n = shortName(card), bank = issuerShort(card.issuer) + ' ';
  return n.startsWith(bank) && /^[A-Z0-9]/.test(n.slice(bank.length)) ? n.slice(bank.length) : n;
};
type ArtCard = Pick<Card, 'issuer' | 'name' | 'imageHue' | 'network'>;
/** Card picture that looks like a real card: bank name, chip, card name, network. Decorative (aria-hidden). */
export function CardArt({ card, small = false, size }: { card: ArtCard; small?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const h = card.imageHue ?? (card.issuer.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 7) % 360;
  const light = card.imageHue === 0 && /apple|quicksilver|active cash/i.test(card.name);
  const style = light
    ? { background: 'linear-gradient(135deg, #f4f4f6, #c9cbd3)', color: '#1d1d2b' }
    : { background: `linear-gradient(135deg, hsl(${h} 58% 38%), hsl(${(h + 35) % 360} 65% 20%) 75%)` };
  const sz = size ?? (small ? 'sm' : undefined);
  return (
    <div className={`card-art${sz ? ' ' + sz : ''}`} style={style} aria-hidden="true">
      <span className="ca-bank">{issuerShort(card.issuer)}</span>
      <span className="ca-chip" />
      <span className="ca-bottom">
        <span className="ca-name">{artName(card)}</span>
        <span className="ca-net">{card.network === 'mastercard' ? <span className="ca-mc"><i /><i /></span> : card.network === 'amex' ? 'AMEX' : card.network === 'visa' ? 'VISA' : 'DISCOVER'}</span>
      </span>
    </div>
  );
}
