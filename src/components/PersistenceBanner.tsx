import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useWallet } from '../lib/useWallet';

/** W4: explain that clearing browser data erases the wallet; ask the browser for persistent storage. */
export function PersistenceBanner() {
  const { wallet, meta, actions } = useWallet();
  const has = wallet.cardIds.length > 0;
  useEffect(() => { if (has && meta.persisted === null) void actions.requestPersistence(); }, [has, meta.persisted, actions]);
  if (meta.corrupt) return <div className="banner" role="alert"><div className="wrap">Your saved wallet could not be read, so we started fresh (a backup copy was kept in your browser). You can re-import an export on the <Link to="/wallet">wallet page</Link>.</div></div>;
  if (meta.saveFailed) return <div className="banner" role="alert"><div className="wrap">Your browser would not save changes (private mode or storage full). Use <Link to="/wallet">Share link / Export</Link> to keep a backup.</div></div>;
  if (!has || wallet.settings.bannerDismissed) return null;
  return (
    <div className="banner" role="region" aria-label="About saving your wallet">
      <div className="wrap row">
        <span className="grow">Your wallet is saved only in this browser. Clearing browser data erases it, so keep a backup with a <Link to="/wallet#backup">share link or export</Link>.
          {meta.persisted ? ' This browser has agreed to keep it.' : ''}</span>
        <button className="btn secondary sm" type="button" onClick={() => actions.setSettings({ bannerDismissed: true })}>Got it</button>
      </div>
    </div>
  );
}
