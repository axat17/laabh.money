import { useCallback, useEffect, useState } from 'react';
import { useData } from '../data';
import { useWallet } from '../useWallet';
import { isNative } from './platform';
import type { NotifyPermission } from './notifications';

/**
 * Deadline reminders (apps only).
 *   const { supported, permission, enable, disable } = useNotifications();
 * supported=false on the website: hide the UI (offer the calendar file instead).
 * Once permission is granted, <NativeBridge/> re-schedules reminders automatically whenever the wallet changes.
 */
export function useNotifications() {
  const supported = isNative();
  const [permission, setPermission] = useState<NotifyPermission>(supported ? 'prompt' : 'unsupported');
  const { cards } = useData();
  const { wallet } = useWallet();
  useEffect(() => {
    if (!supported) return;
    void import('./notifications').then(m => m.notificationPermission()).then(setPermission);
  }, [supported]);
  const enable = useCallback(async (): Promise<NotifyPermission> => {
    if (!supported) return 'unsupported';
    const m = await import('./notifications');
    const p = await m.requestNotificationPermission();
    setPermission(p);
    if (p === 'granted') await m.scheduleDeadlineNotifications(m.planDeadlineNotifications(cards, wallet, new Date()));
    return p;
  }, [supported, cards, wallet]);
  const disable = useCallback(async () => { if (supported) await (await import('./notifications')).cancelDeadlineNotifications(); }, [supported]);
  return { supported, permission, enable, disable };
}
