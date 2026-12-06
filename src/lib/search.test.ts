import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fx } from '../test/fixtures';
import { fuzzyScore, norm, searchCards, searchMerchants } from './search';

describe('search', () => {
  it('normalizes', () => expect(norm('  Café  Ñandú!! ')).toBe('cafe nandu'));
  it('scores exact > prefix > substring > typo, and 0 for misses', () => {
    expect(fuzzyScore('gold', 'Gold')).toBeGreaterThan(fuzzyScore('gol', 'Gold'));
    expect(fuzzyScore('gol', 'Gold Card')).toBeGreaterThan(fuzzyScore('old', 'Gold Card'));
    expect(fuzzyScore('platnum', 'Platinum Card')).toBeGreaterThan(0);
    expect(fuzzyScore('zzz', 'Platinum Card')).toBe(0);
    expect(fuzzyScore('gold platinum', 'Gold Card')).toBe(0);
  });
  it('finds cards by name, issuer, currency, typo', () => {
    expect(searchCards(fx.cards, 'sapphire')[0].id).toBe('chase-sapphire-preferred');
    expect(searchCards(fx.cards, 'chase')[0].id).toBe('chase-sapphire-preferred');
    expect(searchCards(fx.cards, 'membership').map(c => c.id)).toContain('amex-gold');
    expect(searchCards(fx.cards, 'saphire pref')[0].id).toBe('chase-sapphire-preferred');
    expect(searchCards(fx.cards, 'amex plat')[0].id).toBe('amex-platinum');
    expect(searchCards(fx.cards, '')).toHaveLength(fx.cards.length);
    expect(searchCards(fx.cards, 'qqqqq')).toHaveLength(0);
  });
  it('handles everyday typos on the real card list', () => {
    const real = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/cards.json'), 'utf8')) as typeof fx.cards;
    const first = (q: string) => searchCards(real, q)[0]?.id;
    expect(first('amx gold')).toBe('amex-gold');
    expect(first('amex plat')).toBe('amex-platinum');
    expect(first('amex gold')).toBe('amex-gold');
    expect(first('saphire')).toMatch(/^chase-sapphire/);
    expect(first('chase saphire preferd')).toBe('chase-sapphire-preferred');
    expect(searchCards(real, 'capitol one').slice(0, 3).every(c => c.issuer === 'Capital One')).toBe(true);
  });
  it('finds merchants by alias', () => {
    expect(searchMerchants(fx.merchants, 'whole foods market')[0].name).toBe('Whole Foods');
    expect(searchMerchants(fx.merchants, 'costc')[0].name).toBe('Costco');
    expect(searchMerchants(fx.merchants, '')).toEqual([]);
  });
});
