// Card pictures are flat tiles (burgundy / cloud / graphite), chosen from the card's hue. No real logos, no gradients.
import type { Card } from './schema';

export interface CardTile { bg: string; fg: string; border: string }
export const CARD_TILES: CardTile[] = [
  { bg: '#7B1E3A', fg: '#FFFFFF', border: '#7B1E3A' },
  { bg: '#F5F5F7', fg: '#1D1D1F', border: '#D2D2D7' },
  { bg: '#48484A', fg: '#FFFFFF', border: '#48484A' },
];

/** Stable hue for a card without one (from its bank name). */
export const hueFor = (card: Pick<Card, 'issuer' | 'imageHue'>) =>
  card.imageHue ?? (card.issuer.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 7) % 360;

/** The tile for any card: one of three flat looks, picked from the hue (so a bank's cards look related). */
export function cardTile(card: Pick<Card, 'issuer' | 'imageHue'>): CardTile {
  return CARD_TILES[Math.floor((((hueFor(card) % 360) + 360) % 360) / 120) % 3];
}
