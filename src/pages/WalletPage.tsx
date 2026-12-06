import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CardPicker } from '../components/CardPicker';
import { WalletSummary } from '../components/WalletSummary';
import { useWallet } from '../lib/useWallet';
import { useData } from '../lib/data';
import { downloadText } from '../lib/format';
import { usePageTitle } from '../lib/usePageTitle';

function Backup() {
  const { wallet, actions } = useWallet();
  const [link, setLink] = useState('');
  const [msg, setMsg] = useState('');
  const [importText, setImportText] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const share = async () => {
    const url = actions.shareUrl();
    setLink(url);
    try { await navigator.clipboard.writeText(url); setMsg('Link copied to your clipboard.'); } catch { setMsg('Copy the link below.'); }
  };
  const doImport = (text: string) => {
    const r = actions.importJson(text);
    setMsg(r.ok ? 'Wallet imported.' : r.error);
    if (r.ok) setImportText('');
  };
  const clear = () => {
    if (window.confirm('Erase your wallet, used marks, balances and settings from this browser? This cannot be undone. Export first if unsure.')) { actions.clear(); setLink(''); setMsg('All your data was erased from this browser.'); }
  };
  return (
    <section id="backup" className="panel stack" aria-labelledby="bk-h">
      <h2 id="bk-h">Back up &amp; move your wallet</h2>
      <p className="small muted">There is no account. Your wallet lives in this browser only. A share link or an export file is how you back it up or open it on another device.</p>
      <div className="row">
        <button type="button" className="btn" onClick={share} disabled={!wallet.cardIds.length && !Object.keys(wallet.balances).length}>Copy share link</button>
        <button type="button" className="btn secondary" onClick={() => downloadText('laabh-wallet.json', actions.exportJson(), 'application/json')}>Export JSON</button>
        <button type="button" className="btn secondary" onClick={() => file.current?.click()}>Import JSON file</button>
        <input ref={file} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label="Wallet JSON file"
          onChange={async e => { const f = e.target.files?.[0]; if (f) doImport(await f.text()); e.target.value = ''; }} />
      </div>
      {link && <div><label htmlFor="sl" className="small muted">Share link (contains your wallet data, no server involved)</label><textarea id="sl" readOnly rows={3} value={link} onFocus={e => e.currentTarget.select()} /></div>}
      <details><summary>Paste an export instead</summary>
        <div className="stack" style={{ marginTop: 8 }}>
          <label htmlFor="imp" className="sr-only">Exported wallet JSON</label>
          <textarea id="imp" rows={4} value={importText} onChange={e => setImportText(e.target.value)} placeholder='{"cardIds": [...]}' />
          <div><button type="button" className="btn secondary sm" onClick={() => doImport(importText)} disabled={!importText.trim()}>Import pasted JSON</button></div>
        </div></details>
      <div role="status" aria-live="polite" className="small">{msg}</div>
      <hr style={{ width: '100%', border: 0, borderTop: '1px solid var(--border)' }} />
      <div className="row"><button type="button" className="btn danger" onClick={clear}>Clear all my data</button><span className="small muted">Deletes everything Laabh stored in this browser.</span></div>
    </section>
  );
}

export default function WalletPage() {
  usePageTitle('My wallet');
  const { wallet, actions } = useWallet();
  const { cards } = useData();
  const needDate = wallet.cardIds.map(id => cards.find(c => c.id === id)).filter(c => c && c.benefits.some(b => b.resetBasis === 'anniversary'));
  return (
    <div className="stack">
      <h1>My wallet</h1>
      <div className="panel"><CardPicker /></div>
      {wallet.cardIds.length === 0 && <p className="muted">No cards yet. Add the cards you own above, or <Link to="/cards">browse the catalog</Link>.</p>}
      <WalletSummary />
      {needDate.length > 0 && (
        <section className="panel stack" aria-labelledby="od-h">
          <h2 id="od-h">Card open dates</h2>
          <p className="small muted">Some credits reset on your card anniversary instead of Jan 1. Enter the month and day you opened the card (the year matters too, but any past date with the right month and day works).</p>
          {needDate.map(c => c && (
            <div className="row" key={c.id}><label htmlFor={`od-${c.id}`} className="grow">{c.name}</label>
              <input id={`od-${c.id}`} type="date" value={wallet.openDates[c.id] ?? ''} onChange={e => actions.setOpenDate(c.id, e.target.value || null)} /></div>
          ))}
        </section>
      )}
      <Backup />
    </div>
  );
}
