import { describe, expect, it } from 'vitest';
import { fx } from '../test/fixtures';
import { buildInstances, moneyLeft, usedKey, walletSummary } from './benefits';
import { emptyWallet } from './store';

const today = '2026-12-06';
const w = (cardIds: string[], extra = {}) => ({ ...emptyWallet(), cardIds, ...extra });

describe('buildInstances', () => {
  it('flags anniversary credits without open date and resolves with one', () => {
    const none = buildInstances(fx.cards, w(['amex-platinum']), today);
    expect(none.find(i => i.benefit.id === 'clear')!.needsOpenDate).toBe(true);
    const withDate = buildInstances(fx.cards, w(['amex-platinum'], { openDates: { 'amex-platinum': '2023-03-10' } }), today);
    expect(withDate.find(i => i.benefit.id === 'clear')!.window!.key).toBe('anniv-2026-03-10');
  });
  it('tracks used marks per period and expiring soon', () => {
    const key = usedKey('amex-gold', 'uber-cash', '2026-12');
    const inst = buildInstances(fx.cards, w(['amex-gold'], { used: { [key]: true } }), today);
    expect(inst.find(i => i.benefit.id === 'uber-cash')!.used).toBe(true);
    expect(inst.find(i => i.benefit.id === 'dunkin')!.used).toBe(false);
    expect(inst[0].daysLeft).toBe(25);
    const late = buildInstances(fx.cards, w(['amex-gold']), '2026-12-25');
    expect(late[0].expiringSoon).toBe(true);
    // new month => mark no longer applies
    expect(buildInstances(fx.cards, w(['amex-gold'], { used: { [key]: true } }), '2027-01-02').find(i => i.benefit.id === 'uber-cash')!.used).toBe(false);
  });
  it('respects expiresOn', () => {
    const inst = buildInstances(fx.cards, w(['amex-platinum']), '2026-12-06').find(i => i.benefit.id === 'global-entry')!;
    expect(inst.endDate).toBe('2027-06-30');
    expect(buildInstances(fx.cards, w(['amex-platinum']), '2027-07-02').find(i => i.benefit.id === 'global-entry')!.expired).toBe(true);
  });
});

describe('moneyLeft', () => {
  it('splits remaining vs missed for the calendar year', () => {
    const r = moneyLeft(fx.cards, w(['amex-gold']), today);
    // 3 monthly credits ($27/mo): Dec unused still claimable, Jan-Nov missed
    expect(r.remaining).toBe(27);
    expect(r.missed).toBe(27 * 11);
    const marked = moneyLeft(fx.cards, w(['amex-gold'], { used: { [usedKey('amex-gold', 'uber-cash', '2026-03')]: true } }), today);
    expect(marked.used).toBe(10); expect(marked.missed).toBe(27 * 11 - 10);
  });
  it('counts anniversary credits only with open dates', () => {
    const r = moneyLeft(fx.cards, w(['chase-sapphire-preferred']), today);
    expect(r.pendingOpenDate).toBe(50);
    const r2 = moneyLeft(fx.cards, w(['chase-sapphire-preferred'], { openDates: { 'chase-sapphire-preferred': '2025-12-20' } }), today);
    expect(r2.pendingOpenDate).toBe(0);
    expect(r2.remaining).toBeGreaterThanOrEqual(50);
  });
});

describe('walletSummary', () => {
  it('totals fees, benefits, net', () => {
    const s = walletSummary(fx.cards, ['amex-gold', 'citi-double-cash']);
    expect(s.totalFees).toBe(325);
    expect(s.totalBenefits).toBe(27 * 12);
    expect(s.net).toBe(27 * 12 - 325);
    expect(s.perCard[0].paysForItself).toBe(false);
    expect(s.perCard[1].coverage).toBeNull();
    expect(s.currencies).toEqual(['Membership Rewards', 'Cash Back']);
  });
});
