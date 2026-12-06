import type { Card } from '../lib/schema';
import { initials } from '../lib/format';

export function CardArt({ card, small = false }: { card: Pick<Card, 'issuer' | 'name' | 'imageHue' | 'network'>; small?: boolean }) {
  const h = card.imageHue ?? (card.issuer.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 7) % 360;
  const style = { background: `linear-gradient(135deg, hsl(${h} 62% 32%), hsl(${(h + 40) % 360} 70% 18%) 70%), hsl(${h} 60% 30%)` };
  return (
    <div className={`card-art${small ? ' sm' : ''}`} style={style} aria-hidden="true">
      <span className="ca-chip" />
      <span><span className="ca-init">{initials(card.issuer)}</span><br /><span className="ca-name">{card.name}</span></span>
    </div>
  );
}
