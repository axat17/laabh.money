import { describe, expect, it } from 'vitest';
import { fx } from '../test/fixtures';
import { buildInstances, usedKey } from './benefits';
import { rateFor, type ValuationCtx } from './earn';
import {
  CATEGORY_TILES, benefitEmoji, deadlineGroups, dollarsPer100, freeMoneyNow, howOften, money100, moneyTitle, plainCaveats, plainify,
  rankForStore, shortName, storeWarnings, tileFor, tipOfDay, verdict, whyText,
  thisMonthMoney, endsThisMonth, endOfMonth, nextDeadline, deadlineSentence, endsIn, upcomingDeadlines, greeting,
} from './plain';
import { emptyWallet } from './store';

const ctx: ValuationCtx = { currencies: fx.currencies };
const today = '2026-12-06';
const card = (id: string) => fx.cards.find(c => c.id === id)!;
const w = (cardIds: string[], extra = {}) => ({ ...emptyWallet(), cardIds, ...extra });
const BANNED = /multiplier|cpp|currency|period|anniversary|merchant|export|import|\.ics|net value|semiannual|quarterly|valuation|missed/i;

describe('money', () => {
  it('dollarsPer100 = cents per dollar', () => {
    expect(dollarsPer100(card('amex-gold'), 'dining', today, ctx)).toBe(6);
    expect(dollarsPer100(card('citi-double-cash'), 'other', today, ctx)).toBe(2);
  });
  it('money100 formats whole and fractional dollars', () => {
    expect(money100(6)).toBe('$6');
    expect(money100(1.5)).toBe('$1.50');
    expect(money100(4.2000001)).toBe('$4.20');
  });
});

describe('words', () => {
  it('howOften is plain', () => {
    expect(howOften('monthly')).toBe('every month');
    expect(howOften('quarterly')).toBe('every 3 months');
    expect(howOften('semiannual')).toBe('twice a year');
    expect(howOften('annual')).toBe('once a year');
    expect(howOften('annual', 'anniversary')).toMatch(/month you got the card/);
  });
  it('plainify removes banned words and keeps case', () => {
    expect(plainify('Rotating quarterly category; activate each quarter')).not.toMatch(BANNED);
    expect(plainify('Anniversary bonus miles')).toBe('Card-year bonus miles');
    expect(plainify('a semiannual merchant credit')).toBe('a twice-a-year store credit');
  });
  it('moneyTitle', () => {
    expect(moneyTitle({ name: 'Uber Cash', valueUsd: 10 })).toBe('$10 Uber money');
    expect(moneyTitle({ name: 'Dining credit', valueUsd: 10 })).toBe('$10 Dining money');
    expect(moneyTitle({ name: 'Walmart+ credit', valueUsd: 12.95 })).toBe('$12.95 Walmart+ money');
  });
  it('shortName', () => {
    expect(shortName({ name: 'American Express Gold Card', issuer: 'American Express' })).toBe('Amex Gold');
    expect(shortName({ name: 'The Platinum Card from American Express', issuer: 'American Express' })).toBe('Amex Platinum');
    expect(shortName({ name: 'Hilton Honors American Express Surpass Card', issuer: 'American Express' })).toBe('Hilton Honors Surpass');
    expect(shortName({ name: 'Blue Cash Preferred Card from American Express', issuer: 'American Express' })).toBe('Blue Cash Preferred');
    expect(shortName({ name: 'Discover it Cash Back', issuer: 'Discover' })).toBe('Discover it Cash Back');
  });
  it('benefitEmoji picks by keyword', () => {
    expect(benefitEmoji('Airline fee credit')).toBe('✈️');
    expect(benefitEmoji('The Edit hotel credit')).toBe('🏨');
    expect(benefitEmoji('Uber Cash')).toBe('🚕');
    expect(benefitEmoji('Oddball credit')).toBe('🎁');
  });
  it('has 12 tiles and extra labels', () => {
    expect(CATEGORY_TILES).toHaveLength(12);
    expect(tileFor('travel')?.label).toBe('Travel');
    expect(tileFor('nope')).toBeUndefined();
  });
});

describe('which card', () => {
  it('caveats and why are jargon-free', () => {
    const r = rateFor(card('amex-gold'), 'groceries', today, ctx);
    const cav = plainCaveats(r, { categoryHint: 'Walmart and Target usually do not count.' });
    expect(cav.join(' ')).toMatch(/first \$25,000 you spend a year/);
    expect(cav.join(' ')).not.toMatch(BANNED);
    expect(whyText(r)).toMatch(/\$6 for every \$100/);
    expect(whyText(r)).not.toMatch(BANNED);
    expect(whyText(rateFor(card('citi-double-cash'), 'other', today, ctx))).toMatch(/2% back/);
  });
  it('Costco warns non-Visa cards and ranks Visa first', () => {
    const costco = fx.merchants.find(m => m.name === 'Costco')!;
    expect(storeWarnings(costco, card('amex-gold'))[0]).toMatch(/only take Visa/);
    const ranked = rankForStore([card('amex-gold'), card('chase-sapphire-preferred'), card('citi-double-cash')], costco, today, ctx);
    expect(ranked[0].card.network).toBe('visa');
  });
  it('store overrides change the category for that card', () => {
    const target = fx.merchants.find(m => m.name === 'Target')!;
    const r = rankForStore([card('amex-gold')], target, today, ctx)[0];
    expect(r.category).toBe('groceries');
  });
});

describe('free money', () => {
  it('groups by deadline with this month first and card-year last', () => {
    const inst = buildInstances(fx.cards, w(['amex-gold', 'chase-sapphire-preferred']), today);
    const g = deadlineGroups(inst, today);
    expect(g[0].label).toBe('Use before Dec 31 · ends this month');
    expect(g[g.length - 1].key).toBe('card-year');
    expect(g.map(x => x.label).join(' ')).not.toMatch(BANNED);
  });
  it('labels later dates and this-year', () => {
    const inst = buildInstances(fx.cards, w(['amex-platinum']), '2026-03-10');
    const labels = deadlineGroups(inst, '2026-03-10').map(x => x.label);
    expect(labels).toContain('Use before Mar 31 · ends this month');
    expect(labels).toContain('Use before Jun 30');
    expect(labels).toContain('Use this year (before Dec 31)');
  });
  it('freeMoneyNow counts unused money ending this month', () => {
    const key = usedKey('amex-gold', 'uber-cash', '2026-12');
    const inst = buildInstances(fx.cards, w(['amex-gold'], { used: { [key]: true } }), today);
    expect(freeMoneyNow(inst, today)).toEqual({ amount: 17, by: '2026-12-31', thisMonth: true });
    expect(freeMoneyNow([], today).amount).toBe(0);
  });
  it('tipOfDay is a friendly question', () => {
    const inst = buildInstances(fx.cards, w(['amex-gold']), today);
    expect(tipOfDay(inst, today)).toMatch(/^Your Amex Gold gives \$\d+ .* every month\. Used it yet\?$/);
    expect(tipOfDay([], today)).toBeNull();
  });
});

describe('verdict', () => {
  it('free cards are a yes', () => expect(verdict({ annualFeeUsd: 0, benefits: [] }).tone).toBe('yes'));
  it('fee covered by free money => only if you use it', () => {
    const v = verdict(card('amex-platinum'));
    expect(v.headline).toBe('Only if you use the free money.');
    expect(v.detail).toMatch(/more than you pay/);
  });
  it('fee not covered', () => expect(verdict({ annualFeeUsd: 95, benefits: [] }).tone).toBe('think'));
});

describe('home: this month', () => {
  it('counts only money that comes back every month (not the yearly remainder in December)', () => {
    const inst = buildInstances(fx.cards, w(['amex-gold']), today);
    const m = thisMonthMoney(inst, today);
    const monthly = fx.cards.find(c => c.id === 'amex-gold')!.benefits.filter(b => b.period === 'monthly').reduce((s, b) => s + b.valueUsd, 0);
    expect(m.available).toBe(monthly);
    expect(m.items.every(i => i.benefit.period === 'monthly')).toBe(true);
    // the old helper counted everything ending Dec 31 — including money that resets once a year
    const plat = buildInstances(fx.cards, w(['amex-platinum']), today);
    expect(thisMonthMoney(plat, today).available).toBeLessThan(freeMoneyNow(plat, today).amount);
  });
  it('subtracts what you ticked off', () => {
    const key = usedKey('amex-gold', 'uber-cash', '2026-12');
    const inst = buildInstances(fx.cards, w(['amex-gold'], { used: { [key]: true } }), today);
    const m = thisMonthMoney(inst, today);
    expect(m.used).toBe(10);
    expect(m.left).toBe(m.available - 10);
    expect(thisMonthMoney([], today)).toEqual({ available: 0, used: 0, left: 0, items: [] });
  });
});

describe('ends this month (Home = first Free money group)', () => {
  const used = (ids: string[], keys: string[] = []) => w(ids, { used: Object.fromEntries(keys.map(k => [k, true])) });
  for (const day of ['2026-12-06', '2026-12-31', '2027-01-01', '2027-03-31', '2028-02-29', '2026-07-15']) {
    it(`same items and same number on ${day}`, () => {
      const wallet = used(['amex-platinum', 'amex-gold', 'chase-sapphire-preferred'], [usedKey('amex-gold', 'uber-cash', day.slice(0, 7))]);
      const inst = buildInstances(fx.cards, wallet, day).filter(i => i.benefit.valueUsd > 0 && !i.expired);
      const e = endsThisMonth(inst, day);
      const first = deadlineGroups(inst.filter(i => !i.used), day)[0];
      const groupSum = Math.round(100 * (first?.key === endOfMonth(day) ? first.items.reduce((s, i) => s + i.benefit.valueUsd, 0) : 0)) / 100;
      expect(e.left).toBe(groupSum);
      if (e.left > 0) expect(first.label).toMatch(/ends this month$/);
      expect(e.items.every(i => i.endDate!.slice(0, 7) === day.slice(0, 7))).toBe(true);
    });
  }
  it('December includes yearly money that runs out Dec 31', () => {
    const inst = buildInstances(fx.cards, w(['amex-platinum']), today);
    const e = endsThisMonth(inst, today);
    expect(e.items.some(i => i.benefit.period === 'annual')).toBe(true);
    expect(e.total).toBeGreaterThan(thisMonthMoney(inst, today).available);
    expect(e.end).toBe('2026-12-31');
  });
  it('subtracts what you ticked off', () => {
    const key = usedKey('amex-gold', 'uber-cash', '2026-12');
    const e = endsThisMonth(buildInstances(fx.cards, w(['amex-gold'], { used: { [key]: true } }), today), today);
    expect(e.used).toBe(10); expect(e.left).toBe(e.total - 10);
    expect(endsThisMonth([], today)).toEqual({ total: 0, used: 0, left: 0, end: '2026-12-31', items: [] });
  });
});

describe('home: countdown', () => {
  it('finds the next deadline and says it plainly', () => {
    const inst = buildInstances(fx.cards, w(['amex-gold']), '2026-12-07');
    const d = nextDeadline(inst, '2026-12-07')!;
    expect(d.date).toBe('2026-12-31');
    expect(d.days).toBe(24);
    expect(deadlineSentence(d)).toMatch(/ ends in 24 days$/);
    expect(deadlineSentence({ ...d, items: d.items.slice(0, 1) })).toMatch(/^[A-Z].* money ends in 24 days$/);
    expect(nextDeadline([], '2026-12-07')).toBeNull();
  });
  it('endsIn handles today and tomorrow', () => {
    expect(endsIn(0)).toBe('ends today');
    expect(endsIn(1)).toBe('ends tomorrow');
    expect(endsIn(9)).toBe('ends in 9 days');
  });
  it('upcomingDeadlines skips used money and keeps the limit', () => {
    const key = usedKey('amex-gold', 'uber-cash', '2026-12');
    const inst = buildInstances(fx.cards, w(['amex-gold', 'amex-platinum'], { used: { [key]: true } }), today);
    const up = upcomingDeadlines(inst, today, 5);
    expect(up).toHaveLength(5);
    expect(up.some(i => i.usedKey === key)).toBe(false);
    expect(up.map(i => i.endDate)).toEqual([...up.map(i => i.endDate)].sort());
  });
  it('greeting by hour', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(14)).toBe('Good afternoon');
    expect(greeting(20)).toBe('Good evening');
  });
});
