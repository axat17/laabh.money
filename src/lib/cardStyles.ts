// Card pictures are flat tiles (slate / white / blue), chosen from the card's hue. No real logos, no gradients.
import type { Card } from './schema';

export interface CardTile { bg: string; fg: string; border: string }
export const CARD_TILES: CardTile[] = [
  { bg: '#1E293B', fg: '#F8FAFC', border: '#1E293B' },
  { bg: '#FFFFFF', fg: '#0F172A', border: '#D4D4CF' },
  { bg: '#2563EB', fg: '#FFFFFF', border: '#2563EB' },
];

/** Stable hue for a card without one (from its bank name). */
export const hueFor = (card: Pick<Card, 'issuer' | 'imageHue'>) =>
  card.imageHue ?? (card.issuer.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 7) % 360;

/** The tile for any card: one of three flat looks, picked from the hue (so a bank's cards look related). */
export function cardTile(card: Pick<Card, 'issuer' | 'imageHue'>): CardTile {
  return CARD_TILES[Math.floor((((hueFor(card) % 360) + 360) % 360) / 120) % 3];
}
