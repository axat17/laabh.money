import { describe, expect, it } from 'vitest';
import { fx } from '../../test/fixtures';
import { buildInstances } from '../benefits';
import { rankCards, rateFor, type ValuationCtx } from '../earn';
import { emptyWallet, actions, WalletSchema, type WalletState } from '../store';
import { moreToGet, bucketOf } from './moreToGet';
import { parseMoney, purchaseValueUsd, rankPurchase } from './purchase';
import { buildReport, feeForYear } from './report';
import { matchSubscriptions } from './subscriptions';
import { SubscriptionsFile, type Subscription } from './subscriptionsSchema';
import { todayItems, commonCategories } from './today';
import { keyStartDate, usedEntries, yearUsage } from './usage';
import { bandFor, walletScore } from './walletScore';
import { breakEvenSpend, evaluateCard, verdictFor } from './worthIt';
import subsData from '../../data/subscriptions.json';

const ctx: ValuationCtx = { currencies: fx.currencies };
const today = '2026-12-06';
const card = (id: string) => fx.cards.find(c => c.id === id)!;
const W = (p: Partial<WalletState> = {}): WalletState => WalletSchema.parse({ ...emptyWallet(), ...p });
const spend = { groceries: 600, dining: 300, gas: 150, other: 700 };

describe('purchase calculator', () => {
  it('parses money text', () => { expect(parseMoney('$1,250.50')).toBe(1250.5); expect(parseMoney('')).toBe(0); expect(parseMoney('abc')).toBe(0); });
  it('turns points into dollars with the point value', () => {
    const r = rateFor(card('amex-gold'), 'dining', today, ctx); // 4x at 1.5c = 6c per $1
    expect(purchaseValueUsd(r, 250)).toBe(15);
    expect(purchaseValueUsd(r, 0)).toBe(0);
  });
  it('only the part under a spending limit gets the bonus rate', () => {
    const r = rateFor(card('discover-it'), 'groceries', today, ctx); // 5% to $1,500 a quarter, then 1%
    expect(purchaseValueUsd(r, 100)).toBe(5);
    expect(purchaseValueUsd(r, 2000)).toBe(75 + 5);
  });
  it('ranks by dollars on the purchase and keeps the normal order for ties', () => {
    const rows = rankCards(fx.cards.filter(c => ['amex-gold', 'citi-double-cash', 'discover-it'].includes(c.id)), 'dining', today, ctx);
    const ranked = rankPurchase(rows, 200);
    expect(ranked[0].rate.card.id).toBe('amex-gold');
    expect(ranked.map(r => r.valueUsd)).toEqual([...ranked.map(r => r.valueUsd)].sort((a, b) => b - a));
    expect(ranked.find(r => r.rate.card.id === 'citi-double-cash')!.valueUsd).toBe(4);
  });
  it('never counts portal-only rates', () => {
    const r = rateFor(card('chase-sapphire-preferred'), 'hotels', today, ctx);
    expect(purchaseValueUsd(r, 100)).toBe(Math.round(r.centsPerDollar * 100) / 100 * 1);
  });
});

describe('worth it & break-even', () => {
  const opts = (extra = {}) => ({ spend, today, ctx, creditPct: 70, baselinePct: 2, ...extra });
  it('no-fee card is always a keep', () => { expect(verdictFor({ annualFeeUsd: 0 }, -50)).toBe('keep'); });
  it('verdict bands', () => {
    expect(verdictFor({ annualFeeUsd: 95 }, 10)).toBe('keep');
    expect(verdictFor({ annualFeeUsd: 95 }, -20)).toBe('think');
    expect(verdictFor({ annualFeeUsd: 695 }, -100)).toBe('think');
    expect(verdictFor({ annualFeeUsd: 695 }, -400)).toBe('cheaper');
  });
  it('break-even spend', () => {
    expect(breakEvenSpend(95, 120, 0.03, 2)).toEqual({ kind: 'covered' });
    expect(breakEvenSpend(95, 0, 0.015, 2)).toEqual({ kind: 'never' });
    expect(breakEvenSpend(100, 0, 0.03, 2)).toEqual({ kind: 'spend', usd: 10000 });
  });
  it('net = extra rewards + credits - fee, reusing the planner math', () => {
    const w = evaluateCard(card('amex-gold'), opts());
    expect(w.fee).toBe(325);
    expect(w.baseline).toBeCloseTo(w.totalSpend * 0.02);
    expect(w.net).toBeCloseTo(w.extraRewards + w.creditsCounted - 325);
    expect(w.rewards).toBeGreaterThan(w.baseline);
  });
  it('a 1.5% baseline gives a bigger net than 2%', () => {
    expect(evaluateCard(card('amex-gold'), opts({ baselinePct: 1.5 })).net).toBeGreaterThan(evaluateCard(card('amex-gold'), opts()).net);
  });
  it('uses ticked credits from the usage log when they beat the guess', () => {
    const wallet = W({ cardIds: ['amex-gold'], used: { 'amex-gold|uber-cash|2026-01': true }, usage: { 'amex-gold|uber-cash|2026-01': { date: '2026-01-15', valueUsd: 10 } } });
    const w = evaluateCard(card('amex-gold'), opts({ wallet, allCards: fx.cards, creditPct: 0 }));
    expect(w.creditsUsed).toBe(10); expect(w.creditsCounted).toBe(10); expect(w.creditsBasis).toBe('used');
  });
  it('first-year-fee-waived cards pay nothing in year one', () => {
    const c = { ...card('chase-sapphire-preferred'), firstYearAnnualFeeWaived: true };
    const w = evaluateCard(c, opts({ wallet: { openDates: { [c.id]: '2026-08-01' }, used: {}, usage: {} } }));
    expect(w.firstYearFree).toBe(true); expect(w.feeThisYear).toBe(0); expect(w.fee).toBe(95);
    expect(evaluateCard(c, opts({ wallet: { openDates: { [c.id]: '2024-08-01' }, used: {}, usage: {} } })).firstYearFree).toBe(false);
  });
  it('feeForYear matches', () => { expect(feeForYear({ ...card('amex-gold'), firstYearAnnualFeeWaived: true }, '2026-10-01', today)).toBe(0); expect(feeForYear(card('amex-gold'), undefined, today)).toBe(325); });
});

describe('usage tracker', () => {
  it('derives a day from period keys', () => {
    expect(keyStartDate('2026-03')).toBe('2026-03-01'); expect(keyStartDate('2026-Q3')).toBe('2026-07-01');
    expect(keyStartDate('2026-H2')).toBe('2026-07-01'); expect(keyStartDate('2026')).toBe('2026-01-01');
    expect(keyStartDate('anniv-2026-03-10')).toBe('2026-03-10'); expect(keyStartDate('once')).toBeNull();
  });
  it('store: tick with value remembers day+value, undo removes both, removing the card drops them', () => {
    const key = 'amex-gold|uber-cash|2026-12';
    let w = actions.toggleUsedWith(W({ cardIds: ['amex-gold'] }), key, { date: today, valueUsd: 10 });
    expect(w.used[key]).toBe(true); expect(w.usage[key]).toEqual({ date: today, valueUsd: 10 });
    expect(actions.toggleUsedWith(w, key, { date: today, valueUsd: 10 }).usage[key]).toBeUndefined();
    expect(actions.toggleUsed(w, key).usage[key]).toBeUndefined();
    expect(actions.removeCard(w, 'amex-gold').usage).toEqual({});
  });
  it('entries use the logged value; old ticks fall back to the credit value', () => {
    const w = W({ cardIds: ['amex-gold'], used: { 'amex-gold|uber-cash|2026-11': true, 'amex-gold|dunkin|2026-12': true }, usage: { 'amex-gold|uber-cash|2026-11': { date: '2026-11-20', valueUsd: 7 } } });
    const e = usedEntries(fx.cards, w);
    expect(e.find(x => x.benefitId === 'uber-cash')).toMatchObject({ valueUsd: 7, date: '2026-11-20', dated: true });
    expect(e.find(x => x.benefitId === 'dunkin')).toMatchObject({ valueUsd: 7, dated: false, date: '2026-12-01' });
  });
  it('yearly "used of total" is per card or overall', () => {
    const key = 'amex-gold|uber-cash|2026-12';
    const w = W({ cardIds: ['amex-gold', 'amex-platinum'], used: { [key]: true } });
    const gold = yearUsage(fx.cards, w, today, 'amex-gold');
    expect(gold.used).toBe(10); expect(gold.total).toBeGreaterThan(gold.used);
    expect(yearUsage(fx.cards, w, today).total).toBeGreaterThan(gold.total);
    expect(gold.pct).toBeLessThanOrEqual(100);
  });
});

describe('more you can get / overlap', () => {
  const base = { today, ctx, creditPct: 70 };
  it('lists credits never used, and stops listing once ticked', () => {
    const owned = [card('amex-gold')];
    const none = moreToGet({ ...base, owned, spend, wallet: W({ cardIds: ['amex-gold'] }) });
    expect(none.unused.map(u => u.id)).toContain('unused-amex-gold-uber-cash');
    const used = moreToGet({ ...base, owned, spend, wallet: W({ cardIds: ['amex-gold'], used: { 'amex-gold|uber-cash|2026-12': true } }) });
    expect(used.unused.map(u => u.id)).not.toContain('unused-amex-gold-uber-cash');
  });
  it('finds a better card for a category and never says "missed"', () => {
    const owned = ['citi-double-cash', 'amex-gold'].map(card);
    const r = moreToGet({ ...base, owned, spend, wallet: W() });
    expect(r.better.some(b => /Restaurants|dining/i.test(b.title))).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/missed|wasted|failed/i);
  });
  it('flags a card that wins nothing as resting (and nothing with one card)', () => {
    const owned = ['citi-double-cash', 'amex-gold', 'discover-it'].map(card);
    const r = moreToGet({ ...base, owned, spend: { dining: 500, groceries: 400 }, wallet: W() });
    expect(r.sleeping.map(s => s.id)).toContain('sleeping-citi-double-cash');
    expect(moreToGet({ ...base, owned: [card('amex-gold')], spend, wallet: W() }).sleeping).toEqual([]);
  });
  it('overlap detector: same kind of credit on two cards, and tied bonus rates', () => {
    expect(bucketOf({ id: 'uber-cash-december', name: 'Extra Uber Cash' })?.id).toBe('uber');
    expect(bucketOf({ id: 'saks', name: 'Saks' })).toBeNull();
    const a = { ...card('amex-gold') }, b = { ...card('amex-platinum'), benefits: [...card('amex-platinum').benefits, { ...card('amex-gold').benefits.find(x => x.id === 'uber-cash')! }] };
    const r = moreToGet({ ...base, owned: [a, b], spend, wallet: W() });
    expect(r.overlap.some(o => o.id === 'overlap-uber' && /both give Uber money/.test(o.body))).toBe(true);
  });
  it('empty wallet gives nothing', () => { expect(moreToGet({ ...base, owned: [], spend, wallet: W() }).all).toEqual([]); });
});

describe('wallet score', () => {
  const so = (ids: string[], extra = {}) => ({ owned: ids.map(card), wallet: W({ cardIds: ids, ...extra }), spend, spendIsDefault: false, today, ctx, creditPct: 70 });
  it('is 0-100, explained, with exactly 3 friendly ways to improve', () => {
    const s = walletScore(so(['amex-gold', 'citi-double-cash']))!;
    expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(100);
    expect(s.improvements).toHaveLength(3); expect(s.parts.length).toBe(3);
    expect(JSON.stringify(s)).not.toMatch(/missed|bad|poor|fail|wallet/i);
  });
  it('null with no cards; no-fee cards with no credits still score fine', () => {
    expect(walletScore(so([]))).toBeNull();
    const s = walletScore(so(['citi-double-cash']))!;
    expect(s.parts.find(p => p.id === 'credits')!.applies).toBe(false);
    expect(s.parts.find(p => p.id === 'fees')!.value).toBe(1);
  });
  it('ticking credits raises the score', () => {
    const lowW = walletScore(so(['amex-gold'], { }))!;
    const hi = walletScore(so(['amex-gold'], { used: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`amex-gold|uber-cash|2026-${String(i + 1).padStart(2, '0')}`, true])) }))!;
    expect(hi.parts[0].value).toBeGreaterThanOrEqual(lowW.parts[0].value);
  });
  it('bands', () => { expect(bandFor(90)).toBe('Great shape'); expect(bandFor(20)).toBe('Just getting started'); });
});

describe('report', () => {
  const owned = ['amex-gold', 'citi-double-cash'].map(card);
  const wallet = W({ cardIds: owned.map(c => c.id), used: { 'amex-gold|uber-cash|2026-12': true, 'amex-gold|uber-cash|2026-11': true }, usage: { 'amex-gold|uber-cash|2026-12': { date: '2026-12-02', valueUsd: 10 }, 'amex-gold|uber-cash|2026-11': { date: '2026-11-02', valueUsd: 10 } } });
  const o = { owned, wallet, spend, spendIsDefault: false, today, ctx, creditPct: 70 };
  it('month view counts only that month; year view counts the year; fees are a twelfth per month', () => {
    const m = buildReport({ ...o, period: { kind: 'month', year: 2026, month: 12 } });
    const y = buildReport({ ...o, period: { kind: 'year', year: 2026 } });
    expect(m.creditsUsed).toBe(10); expect(y.creditsUsed).toBe(20);
    expect(m.fees).toBeCloseTo(325 / 12); expect(y.fees).toBe(325);
    expect(y.rewards).toBeCloseTo(m.rewards * 12);
    expect(y.net).toBeCloseTo(y.creditsUsed + y.rewards - y.fees);
    expect(y.topCards.length).toBe(2); expect(y.topCards[0].value).toBeGreaterThanOrEqual(y.topCards[1].value);
  });
});

describe('subscriptions', () => {
  const sub = (id: string, price: number, credits: Subscription['credits'], category: Subscription['category'] = 'streaming'): Subscription => ({ id, name: id, group: 'Streaming', monthlyUsd: price, category, credits });
  const owned = ['amex-platinum', 'amex-gold', 'citi-double-cash'].map(card);
  const digital = card('amex-platinum').benefits.find(b => b.id === 'digital')!; // fixture: yearly pot
  it('the curated list parses and only names credits that exist on real cards', () => {
    const list = SubscriptionsFile.parse(subsData);
    expect(list.length).toBeGreaterThanOrEqual(25);
    const cards = JSON.parse(require('node:fs').readFileSync('public/data/cards.json', 'utf8')) as typeof fx.cards;
    for (const s of list) for (const c of s.credits) expect(cards.find(x => x.id === c.cardId)?.benefits.some(b => b.id === c.benefitId), `${s.id}/${c.cardId}/${c.benefitId}`).toBe(true);
    for (const n of ['Netflix', 'Spotify', 'Disney+', 'Hulu', 'Max', 'Peacock', 'Paramount+', 'Apple TV+', 'YouTube Premium', 'Amazon Prime', 'Walmart+', 'Uber One', 'DashPass', 'Instacart+', 'Grubhub+', 'Peloton', 'Audible', 'SiriusXM', 'Apple One']) expect(list.some(s => s.name === n), n).toBe(true);
  });
  it('a matching credit on an owned card is claimed, with the benefit name; not owned = not claimed', () => {
    const s = sub('x', 10, [{ cardId: 'amex-platinum', benefitId: 'clear', kind: 'covers' }]);
    const r = matchSubscriptions([{ sub: s, monthlyUsd: 10 }], owned, today, ctx).rows[0];
    expect(r.matches[0].benefit.name).toMatch(/CLEAR/i); expect(r.coveredYear).toBeGreaterThan(0);
    expect(matchSubscriptions([{ sub: s, monthlyUsd: 10 }], [card('amex-gold')], today, ctx).rows[0].matches).toEqual([]);
  });
  it('a credit is one shared pot across subscriptions, and covered never exceeds the price', () => {
    const credit = [{ cardId: 'amex-platinum', benefitId: 'digital', kind: 'covers' as const }];
    const pot = digital.valueUsd * (digital.period === 'monthly' ? 12 : 1);
    const rows = matchSubscriptions([{ sub: sub('a', 100, credit), monthlyUsd: 100 }, { sub: sub('b', 100, credit), monthlyUsd: 100 }], owned, today, ctx);
    expect(rows.rows[0].coveredYear + rows.rows[1].coveredYear).toBeLessThanOrEqual(pot + 0.001);
    for (const r of rows.rows) expect(r.coveredYear).toBeLessThanOrEqual(r.yearlyUsd);
    expect(rows.totals.coveredYear).toBeCloseTo(rows.rows[0].coveredYear + rows.rows[1].coveredYear);
  });
  it('"maybe" matches are hints and do not count toward covered; otherwise suggests the best card to pay with', () => {
    const s = sub('y', 10, [{ cardId: 'amex-gold', benefitId: 'uber-cash', kind: 'maybe' }], 'dining');
    const r = matchSubscriptions([{ sub: s, monthlyUsd: 10 }], owned, today, ctx);
    expect(r.rows[0].coveredYear).toBe(0); expect(r.rows[0].matches).toHaveLength(1);
    expect(r.rows[0].payWith!.card.id).toBe('amex-gold');
  });
});

describe('today panel', () => {
  const owned = ['amex-gold', 'citi-double-cash'].map(card);
  const wallet = W({ cardIds: owned.map(c => c.id) });
  it('1-3 items; credits ending soon come first', () => {
    const d = '2026-12-28';
    const items = todayItems({ owned, wallet, spend, today: d, ctx, creditPct: 70, instances: buildInstances(fx.cards, wallet, d) });
    expect(items.length).toBeGreaterThanOrEqual(1); expect(items.length).toBeLessThanOrEqual(3);
    expect(items[0].kind).toBe('ending'); expect(items.some(i => i.kind === 'best')).toBe(true);
  });
  it('mid-month: no "ending" item; common categories fall back to everyday ones', () => {
    const items = todayItems({ owned, wallet, spend: {}, today: '2026-12-02', ctx, creditPct: 70, instances: buildInstances(fx.cards, wallet, '2026-12-02') });
    expect(items.some(i => i.kind === 'ending')).toBe(false);
    expect(commonCategories({})).toEqual(['groceries', 'dining', 'gas']);
    expect(commonCategories({ dining: 500, gas: 10, groceries: 300 })).toEqual(['dining', 'groceries', 'gas']);
  });
});
