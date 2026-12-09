// Card pictures are flat tiles (midnight navy / warm ivory / champagne), chosen from the card's hue. No real logos, no gradients.
import type { Card } from './schema';

export interface CardTile { bg: string; fg: string; border: string }
export const CARD_TILES: CardTile[] = [
  { bg: '#0B1B3B', fg: '#F9F5E8', border: '#0B1B3B' },
  { bg: '#F9F5E8', fg: '#0B1B3B', border: '#D9CFB4' },
  { bg: '#D7B57E', fg: '#0B1B3B', border: '#D7B57E' },
];

/** Stable hue for a card without one (from its bank name). */
export const hueFor = (card: Pick<Card, 'issuer' | 'imageHue'>) =>
  card.imageHue ?? (card.issuer.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 7) % 360;

/** The tile for any card: one of three flat looks, picked from the hue (so a bank's cards look related). */
export function cardTile(card: Pick<Card, 'issuer' | 'imageHue'>): CardTile {
  return CARD_TILES[Math.floor((((hueFor(card) % 360) + 360) % 360) / 120) % 3];
}
