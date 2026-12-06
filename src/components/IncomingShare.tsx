import { useEffect, useState } from 'react';
import { decodeWallet, readShareParam, type WalletState } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { plural } from '../lib/format';

function stripParam() {
  const u = new URL(window.location.href);
  u.searchParams.delete('w');
  window.history.replaceState(null, '', u.pathname + u.search + u.hash);
}

/** W2: when opened with ?w=…, offer Load / Merge / Ignore. Never overwrites silently. */
export function IncomingShare() {
  const { wallet, actions } = useWallet();
  const [incoming, setIncoming] = useState<WalletState | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    const code = readShareParam(window.location.search);
    if (!code) return;
    const w = decodeWallet(code);
    if (w) setIncoming(w); else setBad(true);
  }, []);
  if (bad) return <div className="banner" role="alert"><div className="wrap row"><span className="grow">That share link could not be read, so nothing was changed.</span><button className="btn secondary sm" onClick={() => { setBad(false); stripParam(); }}>Dismiss</button></div></div>;
  if (!incoming) return null;
  const done = () => { setIncoming(null); stripParam(); };
  return (
    <div className="banner" role="alertdialog" aria-labelledby="share-h" aria-describedby="share-d">
      <div className="wrap stack">
        <div><strong id="share-h">Someone shared a wallet with you.</strong>{' '}
          <span id="share-d">It has {plural(incoming.cardIds.length, 'card')}. You currently have {plural(wallet.cardIds.length, 'card')}. Nothing changes until you choose.</span></div>
        <div className="row">
          <button className="btn sm" onClick={() => { actions.replace({ ...incoming, settings: { ...incoming.settings, bannerDismissed: wallet.settings.bannerDismissed } }); done(); }}>Load (replace mine)</button>
          <button className="btn sm secondary" onClick={() => { actions.merge(incoming); done(); }}>Merge into mine</button>
          <button className="btn sm secondary" onClick={done}>Ignore</button>
        </div>
      </div>
    </div>
  );
}
