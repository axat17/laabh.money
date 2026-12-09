// Mounted once inside <DataProvider>. On the website it renders nothing and does nothing.
// In the apps it keeps local deadline reminders in step with the wallet (debounced) and wires notification taps.
import { lazy, Suspense, useEffect } from 'react';
import { useData } from '../data';
import { useWallet } from '../useWallet';
import { isNative } from './platform';
const StoreAlertsSync = lazy(() => import('./StoreAlertsSync'));

export function NativeBridge() {
  const native = isNative();
  const { cards, loading } = useData();
  const { wallet } = useWallet();
  useEffect(() => {
    if (!native) return;
    void import('./notifications').then(m => m.wireNotificationTaps()).catch(() => undefined);
    void import('./alerts').then(m => m.wireStoreAlertTaps()).catch(() => undefined);
  }, [native]);
  const { cardIds, openDates, used, settings, debts } = wallet;
  useEffect(() => {
    if (!native || loading || !cards.length) return;
    const t = setTimeout(() => {
      void import('./notifications')
        .then(async m => { const now = new Date(); const { planDebtNotifications } = await import('../debt/reminders'); return m.scheduleDeadlineNotifications([...m.planDeadlineNotifications(cards, { cardIds, openDates, used, settings }, now), ...planDebtNotifications(debts ?? [], now)].slice(0, m.MAX_PENDING)); }) // debt due-day reminders ride along
        .catch(() => undefined);
    }, 1000);
    return () => clearTimeout(t);
  }, [native, loading, cards, cardIds, openDates, used, settings, debts]);
  return native ? <Suspense fallback={null}><StoreAlertsSync /></Suspense> : null;
}
