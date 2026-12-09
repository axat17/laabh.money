import { fx } from '../../test/fixtures';
import { DEFAULT_QUIET, favouriteFromMerchant } from '../nearby/favourites';
import { alertsState, buildPluginConfig, defaultAlertPrefs, parseAlertPrefs, type AlertPerms } from './alerts';

const P = (location: AlertPerms['location'], notifications: AlertPerms['notifications'] = 'granted'): AlertPerms => ({ location, notifications });

describe('permission state machine', () => {
  it('walks off -> needs-location -> needs-always -> needs-notifications -> on', () => {
    expect(alertsState(false, true, P('always'))).toBe('unsupported');
    expect(alertsState(true, false, P('always'))).toBe('off');
    expect(alertsState(true, true, P('prompt', 'prompt'))).toBe('needs-location');
    expect(alertsState(true, true, P('whenInUse', 'prompt'))).toBe('needs-always');
    expect(alertsState(true, true, P('always', 'prompt'))).toBe('needs-notifications');
    expect(alertsState(true, true, P('always', 'granted'))).toBe('on');
  });
  it('detects revoked permission (location or notifications) as blocked, even when it was on', () => {
    expect(alertsState(true, true, P('denied'))).toBe('blocked');
    expect(alertsState(true, true, P('always', 'denied'))).toBe('blocked');
    expect(alertsState(true, true, P('whenInUse', 'denied'))).toBe('blocked');
  });
});

describe('device-local alert preferences', () => {
  it('defaults: off, quiet hours 9pm to 8am', () => {
    expect(defaultAlertPrefs()).toEqual({ on: false, quiet: DEFAULT_QUIET });
    expect(parseAlertPrefs(null)).toEqual(defaultAlertPrefs());
    expect(parseAlertPrefs('not json')).toEqual(defaultAlertPrefs());
  });
  it('keeps valid values and repairs bad hours', () => {
    expect(parseAlertPrefs(JSON.stringify({ on: true, quiet: { enabled: false, startHour: 22, endHour: 7 } }))).toEqual({ on: true, quiet: { enabled: false, startHour: 22, endHour: 7 } });
    expect(parseAlertPrefs(JSON.stringify({ on: 'yes', quiet: { startHour: 99, endHour: -1 } }))).toEqual({ on: false, quiet: DEFAULT_QUIET });
  });
});

describe('what the plugin receives', () => {
  it('one region per favourite with ready-made text, quiet hours and a 4 hour window', () => {
    const costco = fx.merchants.find(m => m.name === 'Costco')!;
    const f = favouriteFromMerchant(costco, { lat: 40.7, lng: -74 });
    const c = buildPluginConfig([f], [fx.cards[0]], fx.merchants, '2026-12-06', { currencies: fx.currencies }, DEFAULT_QUIET);
    expect(c.dedupeHours).toBe(4);
    expect(c.quiet).toEqual(DEFAULT_QUIET);
    expect(c.regions).toHaveLength(1);
    expect(c.regions[0]).toMatchObject({ id: f.id, lat: 40.7, lng: -74, radiusM: 150, title: 'You’re at Costco', route: '#/which-card/store/Costco' });
    expect(c.regions[0].body).toMatch(/back per \$100/);
  });
});
