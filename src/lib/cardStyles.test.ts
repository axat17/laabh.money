import { describe, expect, it } from 'vitest';
import { CARD_TILES, cardTile, hueFor } from './cardStyles';

describe('cardStyles (flat tiles)', () => {
  it('picks one of the three flat tiles from the hue', () => {
    expect(cardTile({ issuer: 'X', imageHue: 10 })).toBe(CARD_TILES[0]);
    expect(cardTile({ issuer: 'X', imageHue: 150 })).toBe(CARD_TILES[1]);
    expect(cardTile({ issuer: 'X', imageHue: 300 })).toBe(CARD_TILES[2]);
  });
  it('is flat: no gradients anywhere', () => {
    for (const t of CARD_TILES) expect(JSON.stringify(t)).not.toContain('gradient');
  });
  it('derives a stable hue from the bank when imageHue is missing', () => {
    const a = hueFor({ issuer: 'Some Bank', imageHue: undefined as unknown as number });
    expect(a).toBe(hueFor({ issuer: 'Some Bank', imageHue: undefined as unknown as number }));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(360);
  });
});
