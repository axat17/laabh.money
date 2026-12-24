import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BRANDS, BRAND_IDS, storeIsBrand } from './brands';
import { rankCards, rateFor } from './earn';
import { portalLine, rankForStore } from './plain';
import { CardsFile, CurrenciesFile, MerchantsFile } from './schema';

const load = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), 'public/data', f), 'utf8'));
const cards = CardsFile.parse(load('cards.json')), merchants = MerchantsFile.parse(load('merchants.json'));
const ctx = { currencies: CurrenciesFile.parse(load('currencies.json')) };
const today = '2026-12-23';
const card = (id: string) => cards.find(c => c.id === id)!;
const store = (n: string) => merchants.find(m => m.name === n)!;

describe('storeIsBrand', () => {
  it('knows sister names and skips lookalikes', () => {
    expect(storeIsBrand('Hampton Inn & Suites', 'hilton')).toBe(true);
    expect(storeIsBrand('Courtyard', 'marriott')).toBe(true);
    expect(storeIsBrand('Delta Air Lines', 'delta')).toBe(true);
    for (const n of ['Delta Sonic Car Wash', 'Delta Hotels']) expect(storeIsBrand(n, 'delta')).toBe(false);
    for (const n of ['United Supermarkets', 'United Colors of Benetton']) expect(storeIsBrand(n, 'united')).toBe(false);
    expect(storeIsBrand('Dollar General', 'car-rentals')).toBe(false);
    expect(storeIsBrand(undefined, 'hilton')).toBe(false);
  });
  it('every brand on a card is a known brand', () => {
    for (const c of cards) for (const e of c.earn) if (e.brand) { expect(BRAND_IDS).toContain(e.brand); expect(BRANDS[e.brand].where).toBeTruthy(); }
  });
});

describe('brand-only bonuses never win a whole category', () => {
  it('a Hilton card is not the answer for "hotels", but is at Hilton', () => {
    const two = [card('amex-hilton-aspire'), card('wells-fargo-autograph-journey')];
    expect(rankCards(two, 'hotels', today, ctx)[0].card.id).toBe('wells-fargo-autograph-journey');
    expect(rankForStore(two, store('Hilton'), today, ctx)[0].card.id).toBe('amex-hilton-aspire');
    expect(rankForStore(two, store('Marriott'), today, ctx)[0].card.id).toBe('wells-fargo-autograph-journey');
  });
  it('airline cards win only at their own airline', () => {
    const two = [card('barclays-jetblue-plus'), card('amex-delta-reserve')];
    expect(rankForStore(two, store('Delta Air Lines'), today, ctx)[0].card.id).toBe('amex-delta-reserve');
    expect(rankForStore(two, store('JetBlue'), today, ctx)[0].card.id).toBe('barclays-jetblue-plus');
  });
  it('Apple Card pays 2% on everything else, 3% at partners of any kind of store', () => {
    expect(rateFor(card('apple-card'), 'other', today, ctx).multiplier).toBe(2);
    expect(rankForStore([card('apple-card')], store('Walgreens'), today, ctx)[0].multiplier).toBe(3);
    expect(rankForStore([card('apple-card')], store('Uber'), today, ctx)[0].multiplier).toBe(3);
  });
  it('Prime Visa 5% is Amazon and Whole Foods only', () => {
    const c = card('amazon-prime-visa');
    expect(rateFor(c, 'groceries', today, ctx).multiplier).toBe(1);
    expect(rankForStore([c], store('Whole Foods Market'), today, ctx)[0].multiplier).toBe(5);
    expect(rankForStore([c], store('Amazon'), today, ctx)[0].multiplier).toBe(5);
  });
  it('shows the brand rate as an extra line, and drops the line at that brand', () => {
    expect(portalLine(rateFor(card('amex-hilton-aspire'), 'hotels', today, ctx))).toBe('Or $7 back per $100 at Hilton hotels.');
    expect(portalLine(rankForStore([card('amex-hilton-aspire')], store('Hilton'), today, ctx)[0])).toBeNull();
  });
  it('a rental-car bonus does not leak into transit or hotels', () => {
    const r = rateFor(card('amex-hilton-aspire'), 'transit', today, ctx);
    expect(r.multiplier).toBe(3); expect(portalLine(r)).toBeNull();
  });
  it('a 3-month bonus on home improvement and department stores covers those stores, never "everything else"', () => {
    const d = [card('discover-it-cash-back')], jan = '2027-01-05';
    expect(rankForStore(d, store('Home Depot'), jan, ctx)[0].multiplier).toBe(5);
    expect(rankForStore(d, store("Macy's"), jan, ctx)[0].multiplier).toBe(5);
    expect(rankForStore(d, store('Nike'), jan, ctx)[0].multiplier).toBe(1);
    expect(rateFor(d[0], 'other', jan, ctx).multiplier).toBe(1);
    expect(rateFor(d[0], 'other', today, ctx).rotatingNext).toBeUndefined();
  });
});
