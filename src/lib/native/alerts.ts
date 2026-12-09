// Store alerts (iOS/Android apps only). The OS watches the places the person chose (CLCircularRegion / GeofencingClient);
// the local plugin plugins/perkpilot-geofence posts the notification when the person arrives, with the app closed.
// Our JS only (re)hands the plugin the list of places + ready-made text. No network, no location history.
import type { Card, Merchant } from '../schema';
import type { Favourite } from '../store';
import type { YMD } from '../dates';
import type { ValuationCtx } from '../earn';
import { buildAlertText, DEFAULT_QUIET, type QuietHours } from '../nearby/favourites';
import { isNative } from './platform';

// ---------- permission state machine ----------
export type LocationPermission = 'prompt' | 'denied' | 'whenInUse' | 'always';
export type AlertsState = 'unsupported' | 'off' | 'needs-location' | 'needs-always' | 'needs-notifications' | 'blocked' | 'on';
export interface AlertPerms { location: LocationPermission; notifications: 'granted' | 'denied' | 'prompt' | 'unsupported' }

/**
 * Where the "Store alerts" switch stands. `wantOn` = the person's own choice.
 * Flow: off -> (switch on) asks "while using" -> then, after our plain-words screen, "always" -> then notifications -> on.
 * 'blocked' = the phone says no (location denied, or notifications denied): we explain how to fix it in Settings.
 */
export function alertsState(supported: boolean, wantOn: boolean, p: AlertPerms): AlertsState {
  if (!supported) return 'unsupported';
  if (!wantOn) return 'off';
  if (p.location === 'denied' || p.notifications === 'denied') return 'blocked';
  if (p.location === 'prompt') return 'needs-location';
  if (p.location === 'whenInUse') return 'needs-always';
  if (p.notifications !== 'granted') return 'needs-notifications';
  return 'on';
}

// ---------- device-local preferences (never synced: a permission is per phone) ----------
export const ALERT_PREFS_KEY = 'perkpilot.storeAlerts.v1';
export interface AlertPrefs { on: boolean; quiet: QuietHours }
export const defaultAlertPrefs = (): AlertPrefs => ({ on: false, quiet: { ...DEFAULT_QUIET } });
export function parseAlertPrefs(text: string | null): AlertPrefs {
  const d = defaultAlertPrefs();
  try {
    const o = JSON.parse(text ?? '') as Partial<AlertPrefs>;
    const h = (n: unknown, fb: number) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 23 ? n : fb);
    return { on: o.on === true, quiet: { enabled: o.quiet?.enabled !== false, startHour: h(o.quiet?.startHour, d.quiet.startHour), endHour: h(o.quiet?.endHour, d.quiet.endHour) } };
  } catch { return d; }
}
export function loadAlertPrefs(): AlertPrefs { try { return parseAlertPrefs(localStorage.getItem(ALERT_PREFS_KEY)); } catch { return defaultAlertPrefs(); } }
export function saveAlertPrefs(p: AlertPrefs) { try { localStorage.setItem(ALERT_PREFS_KEY, JSON.stringify(p)); } catch { /* storage blocked: the switch just will not stick */ } }

// ---------- what we hand the plugin ----------
/** iOS allows 20 monitored regions per app; we cap favourites at 15 and keep room for anything else. */
export interface PluginRegion { id: string; lat: number; lng: number; radiusM: number; title: string; body: string; route: string }
export interface PluginConfig { regions: PluginRegion[]; quiet: QuietHours; dedupeHours: 4 }
export function buildPluginConfig(favs: Favourite[], owned: Card[], merchants: Merchant[], today: YMD, ctx: ValuationCtx, quiet: QuietHours): PluginConfig {
  return {
    regions: favs.map(f => ({ id: f.id, lat: f.lat, lng: f.lng, radiusM: f.radiusM, ...buildAlertText(f, owned, merchants, today, ctx) })),
    quiet, dedupeHours: 4,
  };
}

// ---------- plugin wrapper (lazy: @capacitor/core is not in the website's first load) ----------
interface PluginApi {
  permissionStatus(): Promise<{ location: LocationPermission }>;
  requestWhenInUse(): Promise<{ location: LocationPermission }>;
  requestAlways(): Promise<{ location: LocationPermission }>;
  setRegions(c: PluginConfig): Promise<{ count: number }>;
  clearRegions(): Promise<void>;
  testAlert(c: { title: string; body: string; route: string }): Promise<void>;
  addListener(ev: 'storeAlertTapped', fn: (d: { route?: string }) => void): Promise<{ remove(): void }>;
}
let cached: Promise<PluginApi> | undefined;
const plugin = () => (cached ??= import('@capacitor/core').then(m => m.registerPlugin<PluginApi>('PerkPilotGeofence')));

export async function getAlertPerms(): Promise<AlertPerms> {
  if (!isNative()) return { location: 'prompt', notifications: 'unsupported' };
  const n = await (await import('./notifications')).notificationPermission();
  try { return { location: (await (await plugin()).permissionStatus()).location, notifications: n }; } catch { return { location: 'prompt', notifications: n }; }
}
export async function requestWhenInUse(): Promise<LocationPermission> { return (await (await plugin()).requestWhenInUse()).location; }
export async function requestAlways(): Promise<LocationPermission> { return (await (await plugin()).requestAlways()).location; }
export async function requestAlertNotifications() { return (await import('./notifications')).requestNotificationPermission(); }
/** Replace every region the OS is watching for us. */
export async function applyRegions(c: PluginConfig): Promise<number> { return isNative() ? (await (await plugin()).setRegions(c)).count : 0; }
/** Remove ALL native regions (alerts off). */
export async function clearRegions(): Promise<void> { if (isNative()) await (await plugin()).clearRegions(); }
export async function sendTestAlert(t: { title: string; body: string; route: string }): Promise<void> { if (isNative()) await (await plugin()).testAlert(t); }
let tapWired = false;
/** Android: tapping a store alert opens #/which-card for the store. (iOS taps arrive via the local-notifications listener.) */
export async function wireStoreAlertTaps(): Promise<void> {
  if (!isNative() || tapWired) return;
  tapWired = true;
  (await plugin()).addListener('storeAlertTapped', d => { if (d.route?.startsWith('#/')) location.hash = d.route; }).catch(() => undefined);
}
