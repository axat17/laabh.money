import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useData } from '../data';
import { useOwnedCards, useValuationCtx } from '../../components/walletUi';
import { buildAlertText, type QuietHours } from '../nearby/favourites';
import { useWallet } from '../useWallet';
import { useToday } from '../useToday';
import { alertsState, applyRegions, buildPluginConfig, clearRegions, getAlertPerms, loadAlertPrefs, requestAlertNotifications, requestAlways, requestWhenInUse, saveAlertPrefs, sendTestAlert, type AlertPerms, type AlertPrefs, type AlertsState } from './alerts';
import { isNative } from './platform';


// Device-local preferences as a tiny external store so the Settings card and the background sync agree.
let prefs: AlertPrefs | null = null;
const listeners = new Set<() => void>();
const getPrefs = () => (prefs ??= loadAlertPrefs());
const setPrefs = (p: AlertPrefs) => { prefs = p; saveAlertPrefs(p); listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** Test hook. */
export function resetAlertPrefsForTests() { prefs = null; }

/** Keeps the OS regions in step with favourites, quiet hours and the wallet (best card per store). Mount once (NativeBridge). */
export function useStoreAlertsSync() {
  const native = isNative();
  const p = useSyncExternalStore(subscribe, getPrefs);
  const { wallet } = useWallet();
  const { merchants, loading } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  useEffect(() => {
    if (!native || loading) return;
    const t = setTimeout(() => {
      if (!p.on || !wallet.favourites.length) { void clearRegions().catch(() => undefined); return; }
      void getAlertPerms().then(perms => (alertsState(true, true, perms) === 'on'
        ? applyRegions(buildPluginConfig(wallet.favourites, owned, merchants, today, ctx, p.quiet)).then(() => undefined)
        : clearRegions())).catch(() => undefined);
    }, 800);
    return () => clearTimeout(t);
  }, [native, loading, p, wallet.favourites, owned, merchants, today, ctx]);
}

/** The Settings "Store alerts" section. supported=false on the website (show "Get the app"). */
export function useStoreAlerts() {
  const supported = isNative();
  const p = useSyncExternalStore(subscribe, getPrefs);
  const { wallet } = useWallet();
  const { merchants } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const [perms, setPerms] = useState<AlertPerms>({ location: 'prompt', notifications: supported ? 'prompt' : 'unsupported' });
  const refresh = useCallback(async () => { if (supported) setPerms(await getAlertPerms()); }, [supported]);
  useEffect(() => {
    void refresh();
    const on = () => { if (document.visibilityState === 'visible') void refresh(); }; // coming back from the phone's Settings
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [refresh]);
  const state: AlertsState = alertsState(supported, p.on, perms);

  /** Runs after our plain-words screen: the "always" ask, then notifications. Returns the state reached. */
  const turnOn = useCallback(async (): Promise<AlertsState> => {
    if (!supported) return 'unsupported';
    setPrefs({ ...getPrefs(), on: true });
    let loc = (await getAlertPerms()).location;
    if (loc === 'prompt') loc = await requestWhenInUse();
    if (loc === 'whenInUse') loc = await requestAlways();
    const n = loc === 'denied' ? 'denied' : await requestAlertNotifications();
    const next = { location: loc, notifications: n } as AlertPerms;
    setPerms(next);
    return alertsState(true, true, next);
  }, [supported]);
  const turnOff = useCallback(async () => { setPrefs({ ...getPrefs(), on: false }); await clearRegions().catch(() => undefined); }, []);
  const setQuiet = useCallback((q: Partial<QuietHours>) => setPrefs({ ...getPrefs(), quiet: { ...getPrefs().quiet, ...q } }), []);
  const testText = useMemo(() => {
    const f = wallet.favourites[0];
    return f ? buildAlertText(f, owned, merchants, today, ctx) : { title: 'Test alert from PerkPilot', body: 'This is how a store alert will look.', route: '#/which-card' };
  }, [wallet.favourites, owned, merchants, today, ctx]);
  const test = useCallback(() => sendTestAlert(testText), [testText]);
  return { supported, prefs: p, state, perms, turnOn, turnOff, setQuiet, test, refresh };
}
