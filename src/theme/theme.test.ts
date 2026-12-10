import { describe, expect, it } from 'vitest';
import { palettes } from './theme';

// WCAG AA checks for the brand palette (light and dark).
const lum = (hex: string) => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('brand palette meets WCAG AA', () => {
  for (const [name, p] of Object.entries(palettes)) {
    it(`${name}: text pairs >= 4.5:1`, () => {
      const pairs: [string, string, string][] = [
        ['ink on page', p.text.primary, p.background.default], ['ink on card', p.text.primary, p.background.paper],
        ['muted on page', p.text.secondary, p.background.default], ['muted on card', p.text.secondary, p.background.paper],
        ['primary on page', p.primary.main, p.background.default], ['primary link on page', p.primary.dark, p.background.default], ['primary link on card', p.primary.dark, p.background.paper],
        ['button text', p.primary.contrastText, p.primary.main], ['success on card', p.success.main, p.background.paper], ['success on page', p.success.main, p.background.default],
        ['warning on card', p.warning.main, p.background.paper], ['warning on page', p.warning.main, p.background.default],
        ['error on card', p.error.main, p.background.paper], ['error on page', p.error.main, p.background.default],
      ];
      for (const [what, fg, bg] of pairs) expect(ratio(fg, bg), `${name} ${what}`).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: input border >= 3:1 against the card`, () => expect(ratio(p.input, p.background.paper)).toBeGreaterThanOrEqual(3));
  }
});
