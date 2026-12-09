import { fx } from '../../test/fixtures';
import { usedKey } from '../benefits';
import { emptyWallet } from '../store';
import { localYmd, MAX_PENDING, planDeadlineNotifications, scheduleDeadlineNotifications } from './notifications';

const w = (cardIds: string[], extra = {}) => ({ ...emptyWallet(), cardIds, ...extra });
const now = new Date(2026, 11, 6, 12, 0, 0); // 2026-12-06 noon local

describe('planDeadlineNotifications', () => {
  it('schedules 7 and 1 days before each deadline at 9am local, grouped per day', () => {
    const plan = planDeadlineNotifications(fx.cards, w(['amex-gold']), now);
    expect(plan.length).toBeGreaterThan(0);
    for (const p of plan) {
      expect(p.at.getHours()).toBe(9);
      expect(p.at.getMinutes()).toBe(0);
      expect(p.at.getTime()).toBeGreaterThan(now.getTime());
    }
    // Monthly credits end 2026-12-31 -> reminders on Dec 24 and Dec 30
    const dec = plan.filter(p => p.key.startsWith('2026-12-31|'));
    expect(dec.map(p => localYmd(p.at))).toEqual(['2026-12-24', '2026-12-30']);
    expect(dec[0].title).toMatch(/ends in 7 days$/);
    expect(dec[1].title).toMatch(/ends tomorrow$/);
    expect(new Set(plan.map(p => p.id)).size).toBe(plan.length); // stable, unique ids
    expect(planDeadlineNotifications(fx.cards, w(['amex-gold']), now).map(p => p.id)).toEqual(plan.map(p => p.id));
  });
  it('skips free money already ticked as used', () => {
    const all = planDeadlineNotifications(fx.cards, w(['amex-gold']), now);
    const used = { [usedKey('amex-gold', 'uber-cash', '2026-12')]: true, [usedKey('amex-gold', 'dunkin', '2026-12')]: true };
    const fewer = planDeadlineNotifications(fx.cards, w(['amex-gold'], { used }), now);
    const titles = (ps: typeof all) => ps.filter(p => p.key.startsWith('2026-12-31|')).map(p => p.title + p.body).join(' ');
    expect(titles(all)).toMatch(/Uber/);
    expect(titles(fewer)).not.toMatch(/Uber/);
  });
  it('drops reminders whose time has passed and honours custom lead days / cap', () => {
    const late = new Date(2026, 11, 30, 10, 0, 0);
    const plan = planDeadlineNotifications(fx.cards, w(['amex-gold']), late);
    expect(plan.some(p => p.key === '2026-12-31|7')).toBe(false);
    expect(plan.some(p => p.key === '2026-12-31|1')).toBe(false); // 9am on the 30th already passed
    const custom = planDeadlineNotifications(fx.cards, w(['amex-gold']), now, { leadDays: [3] });
    expect(custom.every(p => p.key.endsWith('|3'))).toBe(true);
    expect(planDeadlineNotifications(fx.cards, w(fx.cards.map(c => c.id)), now).length).toBeLessThanOrEqual(MAX_PENDING);
    expect(planDeadlineNotifications(fx.cards, w(['amex-gold']), now, { max: 1 })).toHaveLength(1);
  });
  it('empty wallet -> nothing; web -> scheduling is a no-op', async () => {
    expect(planDeadlineNotifications(fx.cards, w([]), now)).toEqual([]);
    expect(await scheduleDeadlineNotifications([{ id: 1, at: now, title: 't', body: 'b', key: 'k' }])).toBe(0);
  });
});
