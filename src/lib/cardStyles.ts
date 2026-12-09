// Card pictures are flat tiles (teal / sand / copper), chosen from the card's hue. No real logos, no gradients.
import type { Card } from './schema';

export interface CardTile { bg: string; fg: string; border: string }
export const CARD_TILES: CardTile[] = [
  { bg: '#0F3D3E', fg: '#FAF6EE', border: '#0F3D3E' },
  { bg: '#F2EBDD', fg: '#14201F', border: '#D9CDB4' },
  { bg: '#C27A2C', fg: '#14201F', border: '#C27A2C' },
];

/** Stable hue for a card without one (from its bank name). */
export const hueFor = (card: Pick<Card, 'issuer' | 'imageHue'>) =>
  card.imageHue ?? (card.issuer.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 7) % 360;

/** The tile for any card: one of three flat looks, picked from the hue (so a bank's cards look related). */
export function cardTile(card: Pick<Card, 'issuer' | 'imageHue'>): CardTile {
  return CARD_TILES[Math.floor((((hueFor(card) % 360) + 360) % 360) / 120) % 3];
}
