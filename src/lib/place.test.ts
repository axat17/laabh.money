import { describe, expect, it } from 'vitest';
import merchants from '../../public/data/merchants.json';
import { guessKind, placeName, resolvePlace } from './place';
import type { Merchant } from './schema';
import { searchMerchants } from './search';

const go = (q: string) => decodeURIComponent(resolvePlace(q, searchMerchants(merchants as Merchant[], q)) ?? 'ask');

describe('any place works', () => {
  it('knows a ramen place is a restaurant', () => { expect(go('ani ramen')).toBe('/which-card/dining?at=Ani Ramen'); });
  it('a restaurant we do not have still gets the restaurant answer', () => {
    expect(go('nonnas corner trattoria')).toBe('/which-card/dining?at=Nonnas Corner Trattoria');
    expect(go('Zzyx Thai Kitchen')).toBe('/which-card/dining?at=Zzyx Thai Kitchen');
  });
  it('a name that says nothing asks what it is', () => { expect(go('Zzyxqv Vrmm')).toBe('ask'); });
  it('stores we know still win, typos included', () => {
    expect(go('costco')).toContain('/store/Costco'); expect(go('starbuks')).toBe('/which-card/store/Starbucks'); expect(go('whole foods')).toContain('/store/Whole Foods');
  });
  it('shops that only sound like food are not restaurants', () => {
    expect(guessKind('Pizza Supply Store')).toBe('other'); expect(guessKind('Kwik Mart')).toBe('groceries'); expect(guessKind('Barnes')).toBeUndefined();
  });
  it('tidies lower-case names only', () => { expect(placeName('  ani  ramen ')).toBe('Ani Ramen'); expect(placeName('KPOT bbq')).toBe('KPOT bbq'); });
});
