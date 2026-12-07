import { describe, expect, it } from 'vitest';
import cards from '../../public/data/cards.json';
import { CARD_STYLES, cardStyle, hueFor, hueStyle } from './cardStyles';

describe('cardStyles', () => {
  it('uses hand-tuned looks for popular cards', () => {
    expect(cardStyle({ id: 'amex-platinum', issuer: 'American Express', imageHue: 220 })).toBe(CARD_STYLES['amex-platinum']);
    expect(cardStyle({ id: 'amex-gold', issuer: 'American Express', imageHue: 45 }).finish).toBe('metal');
  });
  it('covers at least 25 real cards, and every hand-tuned id exists in the data', () => {
    const ids = new Set((cards as { id: string }[]).map(c => c.id));
    const tuned = Object.keys(CARD_STYLES);
    expect(tuned.length).toBeGreaterThanOrEqual(25);
    for (const id of tuned) expect(ids.has(id), id).toBe(true);
  });
  it('falls back to a gradient from imageHue', () => {
    const s = cardStyle({ id: 'made-up-card', issuer: 'Some Bank', imageHue: 120 });
    expect(s).toEqual(hueStyle(120));
    expect(s.bg).toContain('hsl(120 ');
    expect(s.ink).toBe('light');
  });
  it('derives a stable hue from the bank when imageHue is missing', () => {
    const a = hueFor({ issuer: 'Some Bank', imageHue: undefined as unknown as number });
    expect(a).toBe(hueFor({ issuer: 'Some Bank', imageHue: undefined as unknown as number }));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(360);
    expect(cardStyle({ id: 'x', issuer: 'Some Bank', imageHue: undefined as unknown as number }).bg).toContain(`hsl(${a} `);
  });
});
