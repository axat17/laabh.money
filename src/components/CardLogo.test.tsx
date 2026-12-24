import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BANK_LETTERS, BANK_LOGOS } from './bankLogos';
import { CardLogo } from './CardLogo';
import cards from '../../public/data/cards.json';

describe('bank logos', () => {
  it('shows a real logo or short letters for every bank, and never loads a picture', () => {
    for (const issuer of new Set(cards.map(c => c.issuer))) {
      const { container, unmount } = render(<CardLogo card={{ issuer }} />);
      expect(container.querySelector('img'), issuer).toBeNull();
      if (BANK_LOGOS[issuer]) expect(container.querySelector('path')!.getAttribute('d')!.length).toBeGreaterThan(20);
      else expect(container.querySelector('text')!.textContent, issuer).toMatch(/^\w{1,4}$/);
      expect(container.firstElementChild!.getAttribute('aria-hidden')).toBe('true');
      unmount();
    }
  });
  it('every name in the logo lists is a bank we have', () => {
    const known = new Set(cards.map(c => c.issuer));
    for (const k of [...Object.keys(BANK_LOGOS), ...Object.keys(BANK_LETTERS)]) expect(known.has(k), k).toBe(true);
  });
});
