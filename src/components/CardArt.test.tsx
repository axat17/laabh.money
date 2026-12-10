import { act, fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { CardArt, PictureNote } from './CardArt';
import { isAllowedImage, resetCardImagesForTests, setCardImageFile } from '../lib/cardImages';
import { getWalletStore } from '../lib/useWallet';
import { withImage, validateItem } from '../lib/admin';
import type { Card } from '../lib/schema';
import cards from '../../public/data/cards.json';

const card = { ...(cards as unknown as Card[]).find(c => c.id === 'amex-gold')! };
const img = (url: string) => ({ url, w: 480, h: 304, source: 'test', checkedAt: '2026-12-09' });
const URL_OK = 'https://icm.aexp-static.com/x/gold.png';
const q = (c: HTMLElement) => c.querySelector('img');

describe('card pictures', () => {
  beforeEach(() => { localStorage.clear(); getWalletStore().update(w => ({ ...w, settings: { ...w.settings, showPictures: true } })); resetCardImagesForTests(); });

  it('allows only https issuer hosts', () => {
    expect(isAllowedImage({ url: URL_OK })).toBe(true);
    for (const u of ['http://icm.aexp-static.com/a.png', 'https://evil.example.com/a.png', 'https://americanexpress.com.evil.io/a.png', 'data:image/png;base64,AAA', 'javascript:alert(1)', 'nope', 'https://u:p@chase.com/a.png'])
      expect(isAllowedImage({ url: u }), u).toBe(false);
    expect(isAllowedImage({ url: 'https://upload.wikimedia.org/a.png' })).toBe(false);
    expect(isAllowedImage({ url: 'https://upload.wikimedia.org/a.png', license: 'CC0', author: 'x' })).toBe(true);
  });

  it('shows the picture with the right attributes and a meaningful alt', () => {
    act(() => setCardImageFile({ 'amex-gold': img(URL_OK) }));
    const { container } = render(<CardArt card={card} />);
    const i = q(container)!;
    expect(i.getAttribute('alt')).toMatch(/Gold card$/);
    expect(i.getAttribute('loading')).toBe('lazy'); expect(i.getAttribute('decoding')).toBe('async');
    expect(i.getAttribute('referrerpolicy')).toBe('no-referrer'); expect(i.hasAttribute('crossorigin')).toBe(false);
    expect(i.getAttribute('width')).toBe('480'); expect(i.getAttribute('height')).toBe('304');
    // Styles come from the MUI theme (emotion class), so read the computed style (or the emitted rule).
    const frame = container.querySelector('[data-card-frame]') as HTMLElement;
    const css = [...document.querySelectorAll('style')].map(s => s.textContent + [...(s.sheet?.cssRules ?? [])].map(r => r.cssText).join('')).join('');
    expect(getComputedStyle(frame).aspectRatio || (css.match(/aspect-ratio:\s*([\d.]+)/)?.[1] ?? '')).toMatch(/^1.586/);
  });

  it('a card\'s own image overrides the file; a disallowed one is ignored', () => {
    act(() => setCardImageFile({ 'amex-gold': img(URL_OK) }));
    expect(q(render(<CardArt card={{ ...card, image: img('https://www.chase.com/own.png') }} />).container)!.getAttribute('src')).toBe('https://www.chase.com/own.png');
    expect(q(render(<CardArt card={{ ...card, image: img('https://evil.example.com/x.png') }} />).container)).toBeNull();
  });

  it('falls back to the generated art on error and does not retry that URL', () => {
    act(() => setCardImageFile({ 'amex-gold': img(URL_OK) }));
    const { container } = render(<CardArt card={card} />);
    fireEvent.error(q(container)!);
    expect(q(container)).toBeNull();
    expect(container.textContent).toContain('Gold');
    expect(q(render(<CardArt card={card} size="sm" />).container)).toBeNull();
  });

  it('renders no <img> at all when the setting is off', () => {
    act(() => setCardImageFile({ 'amex-gold': img(URL_OK) }));
    getWalletStore().update(w => ({ ...w, settings: { ...w.settings, showPictures: false } }));
    const { container } = render(<><CardArt card={card} /><CardArt card={card} size="sm" /><PictureNote /></>);
    expect(q(container)).toBeNull();
    expect(container.querySelector('[data-picture-note]')).toBeNull();
  });

  it('shows the issuer footnote only when pictures are on and known', () => {
    expect(render(<PictureNote />).container.textContent).toBe('');
    act(() => setCardImageFile({ 'amex-gold': img(URL_OK) }));
    expect(render(<PictureNote />).container.textContent).toContain('belong to their issuers');
  });
});

describe('admin picture field data', () => {
  it('adds, keeps size and removes the picture', () => {
    const a = withImage({ id: 'x' }, URL_OK, '2026-12-09');
    expect((a.image as { w: number }).w).toBe(480);
    expect((withImage(a, URL_OK, '2026-12-09', { w: 600, h: 380 }).image as { h: number }).h).toBe(380);
    expect('image' in withImage(a, null, '2026-12-09')).toBe(false);
  });
  it('rejects a card whose image host is not allowed', () => {
    const bad = { ...card, image: img('https://evil.example.com/x.png') };
    expect(validateItem('card', card.id, bad).ok).toBe(false);
    expect(validateItem('card', card.id, { ...card, image: img(URL_OK) }).ok).toBe(true);
  });
});
