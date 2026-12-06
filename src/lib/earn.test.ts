import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fx } from '../test/fixtures';
import { bestUnowned, rankCards, rateFor, type ValuationCtx } from './earn';

const ctx: ValuationCtx = { currencies: fx.currencies };
const today = '2026-12-06';
const card = (id: string) => fx.cards.find(c => c.id === id)!;

describe('rateFor', () => {
  it('multiplies by cents per point', () => {
    const r = rateFor(card('amex-gold'), 'dining', today, ctx);
    expect(r.multiplier).toBe(4); expect(r.centsPerDollar).toBe(6);
  });
  it('handles caps and post-cap rate', () => {
    const r = rateFor(card('amex-gold'), 'groceries', today, ctx);
    expect(r.cap).toEqual({ amountUsd: 25000, period: 'annual' });
    expect(r.afterCapMultiplier).toBe(1); expect(r.afterCapCents).toBe(1.5);
    expect(r.reason).toContain('then 1x');
  });
  it('uses the active rotating quarter, else base', () => {
    const g = rateFor(card('discover-it'), 'groceries', today, ctx);
    expect(g.source).toBe('rotating'); expect(g.multiplier).toBe(5); expect(g.cap?.period).toBe('quarterly');
    const gas = rateFor(card('discover-it'), 'gas', today, ctx);
    expect(gas.source).toBe('base'); expect(gas.multiplier).toBe(1);
    expect(gas.rotatingNext?.quarter).toBe(1);
    expect(gas.notes.join(' ')).toMatch(/Next quarter/);
    expect(rateFor(card('discover-it'), 'gas', '2027-02-01', ctx).multiplier).toBe(5);
  });
  it('flags portal-only earn and parent categories', () => {
    expect(rateFor(card('chase-sapphire-preferred'), 'hotels', today, ctx).portalOnly).toBe(true);
    const t = rateFor(card('chase-sapphire-preferred'), 'flights', today, ctx);
    expect(t.source).toBe('parent'); expect(t.multiplier).toBe(2);
  });
  it('respects valuation low/high and per-currency overrides', () => {
    expect(rateFor(card('amex-gold'), 'dining', today, { ...ctx, valuation: 'low' }).centsPerDollar).toBe(4);
    expect(rateFor(card('amex-gold'), 'dining', today, { ...ctx, valuation: 'high' }).centsPerDollar).toBe(8);
    expect(rateFor(card('amex-gold'), 'dining', today, { ...ctx, cppOverrides: { 'amex-mr': 0.5 } }).centsPerDollar).toBe(2);
  });
  it('falls back to card pointValueCents when currency is unknown', () => {
    expect(rateFor(card('amex-gold'), 'dining', today, { currencies: [] }).cpp).toBe(1.5);
  });
});

describe('rankCards', () => {
  it('ranks by value and by raw multiplier', () => {
    const owned = ['amex-gold', 'chase-sapphire-preferred', 'citi-double-cash'].map(card);
    expect(rankCards(owned, 'dining', today, ctx).map(r => r.card.id)).toEqual(['amex-gold', 'chase-sapphire-preferred', 'citi-double-cash']);
    // 'other': double cash 2x*1 = 2c beats gold base 1x*1.5
    expect(rankCards(owned, 'other', today, ctx)[0].card.id).toBe('citi-double-cash');
    // multiplier mode: gold 4x vs citi 2x on streaming? sapphire 3x wins
    expect(rankCards(owned, 'streaming', today, { ...ctx, mode: 'multiplier' })[0].card.id).toBe('chase-sapphire-preferred');
  });
  it('bestUnowned only when it beats the wallet best and skips closed cards', () => {
    const owned = ['citi-double-cash'];
    const best = rankCards([card('citi-double-cash')], 'dining', today, ctx)[0];
    expect(bestUnowned(fx.cards, owned, 'dining', today, ctx, best)!.card.id).toBe('amex-gold');
    const gold = rankCards([card('amex-gold')], 'dining', today, ctx)[0];
    expect(bestUnowned(fx.cards, ['amex-gold'], 'dining', today, ctx, gold)).toBeNull();
    expect(bestUnowned(fx.cards, [], 'other', today, ctx)!.card.id).not.toBe('old-closed');
  });
});

describe('cash back cards that earn bank points', () => {
  const read = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), 'public/data', f), 'utf8'));
  const cards = read('cards.json'), currencies = read('currencies.json');
  const cfu = cards.find((c: { id: string }) => c.id === 'chase-freedom-unlimited');
  it('Freedom Unlimited alone pays plain cash back (1¢ a point)', () => {
    expect(rateFor(cfu, 'other', '2026-12-06', { currencies, pairedCurrencies: [] }).cpp).toBe(1);
  });
  it('Freedom Unlimited with a Sapphire counts points at the points value', () => {
    expect(rateFor(cfu, 'other', '2026-12-06', { currencies, pairedCurrencies: ['chase-ur'] }).cpp).toBeGreaterThan(1);
  });
  it('a rotating bonus never applies to "everything else"', () => {
    const cff = cards.find((c: { id: string }) => c.id === 'chase-freedom-flex');
    expect(rateFor(cff, 'other', '2026-12-06', { currencies }).multiplier).toBe(cff.baseEarn);
  });
});
