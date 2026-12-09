import { describe, expect, it } from 'vitest';
import { shouldLoadAnalytics } from './analytics';

const T = 'abcdef0123456789abcdef0123456789';
describe('Cloudflare Web Analytics loader', () => {
  it('stays off without a token, in the apps, or with a bad token', () => {
    expect(shouldLoadAnalytics(undefined, {})).toBe(false);
    expect(shouldLoadAnalytics('', {})).toBe(false);
    expect(shouldLoadAnalytics('x"><script>', {})).toBe(false);
    expect(shouldLoadAnalytics(T, {}, undefined, true)).toBe(false);
  });
  it('honours Do Not Track and Global Privacy Control', () => {
    expect(shouldLoadAnalytics(T, { doNotTrack: '1' })).toBe(false);
    expect(shouldLoadAnalytics(T, {}, { doNotTrack: '1' })).toBe(false);
    expect(shouldLoadAnalytics(T, { globalPrivacyControl: true })).toBe(false);
    expect(shouldLoadAnalytics(T, { doNotTrack: '0', globalPrivacyControl: false })).toBe(true);
  });
});
