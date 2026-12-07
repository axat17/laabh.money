import { useEffect, useRef, useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useWallet } from '../lib/useWallet';
import { useToast } from '../ui/Toast';

const onlineSub = (cb: () => void) => { window.addEventListener('online', cb); window.addEventListener('offline', cb); return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); }; };

/** Replaces the old persistence banner: one friendly toast after the first card, plus rare problem notes. */
export function SaveNotices() {
  const { wallet, meta, actions } = useWallet();
  const toast = useToast();
  const has = wallet.cardIds.length > 0;
  const prev = useRef(has);
  useEffect(() => { if (has && meta.persisted === null) void actions.requestPersistence(); }, [has, meta.persisted, actions]);
  useEffect(() => {
    if (has && !prev.current && !wallet.settings.bannerDismissed) {
      toast({ text: 'Saved on this device — no sign-up needed.', tone: 'success', action: { label: 'Make a backup', to: '/backup' }, ms: 9000 });
      actions.setSettings({ bannerDismissed: true });
    }
    prev.current = has;
  }, [has, wallet.settings.bannerDismissed, toast, actions]);
  const online = useSyncExternalStore(onlineSub, () => navigator.onLine, () => true);
  if (meta.corrupt) return <div className="banner" role="alert"><div className="wrap">We couldn’t read your saved cards, so we started fresh. If you have a backup, <Link to="/backup">open it here</Link>.</div></div>;
  if (meta.saveFailed) return <div className="banner" role="alert"><div className="wrap">This browser won’t save your cards (maybe private mode). <Link to="/backup">Save a backup</Link> so you don’t lose them.</div></div>;
  if (!online) return <div className="banner" role="status"><div className="wrap row"><WifiOff size={18} aria-hidden="true" />You’re offline. Your cards still work — card facts may be a little old.</div></div>;
  return null;
}
