import { useRef, useState } from 'react';
import { useToast } from '../components/Toast';
import { PageIntro } from '../components/ui';
import { downloadText, plural } from '../lib/format';
import { shareUrl } from '../lib/store';
import { useWallet } from '../lib/useWallet';

export default function BackupPage() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState('');
  const [sure, setSure] = useState(false);
  const has = wallet.cardIds.length > 0;
  const copy = async () => {
    const url = shareUrl(wallet, window.location, '#/');
    setLink(url);
    try { await navigator.clipboard.writeText(url); toast({ text: '✓ Link copied. Keep it somewhere safe.' }); }
    catch { toast({ text: 'Copy the link shown below.' }); }
  };
  const open = async (f: File | undefined) => {
    if (!f) return;
    const before = wallet;
    const r = actions.importJson(await f.text());
    if (r.ok) toast({ text: `✓ Opened your backup (${plural(r.wallet.cardIds.length, 'card')})`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
    else toast({ text: 'That file isn’t a Laabh backup, so nothing changed.' });
    if (file.current) file.current.value = '';
  };
  return (
    <div className="stack">
      <PageIntro emoji="💾" title="Save or move my cards" what="Your cards are saved on this device only. No account needed. To keep them safe or use them on another phone:" />
      <section className="panel stack-sm">
        <button type="button" className="btn big wide" onClick={copy} disabled={!has}>📋 Copy my secret link</button>
        <p className="muted" style={{ margin: 0 }}>Open this link on any phone or computer to get your cards back. Send it to your other phone. Only share it with people you trust.</p>
        {link && <><label htmlFor="link" className="small">Your link</label><textarea id="link" readOnly rows={3} value={link} onFocus={e => e.target.select()} /></>}
      </section>
      <section className="panel stack-sm">
        <button type="button" className="btn secondary big wide" disabled={!has} onClick={() => downloadText('laabh-my-cards.json', actions.exportJson(), 'application/json')}>💾 Download a backup file</button>
        <p className="muted" style={{ margin: 0 }}>Saves a small file with your cards. Keep it in your email or cloud drive.</p>
      </section>
      <section className="panel stack-sm">
        <button type="button" className="btn secondary big wide" onClick={() => file.current?.click()}>📂 Open a backup file</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={e => open(e.target.files?.[0])} />
        <p className="muted" style={{ margin: 0 }}>Pick a backup file you saved before. Your cards come back.</p>
      </section>
      <section className="stack-sm">
        {!sure
          ? <button type="button" className="btn danger" onClick={() => setSure(true)} disabled={!has}>🗑️ Remove everything</button>
          : <div className="note stack-sm" role="alert"><p style={{ margin: 0 }}><strong>Are you sure?</strong> This removes all your cards and ticks from this device.</p>
              <div className="row"><button type="button" className="btn danger" onClick={() => { const before = wallet; actions.clear(); setSure(false); toast({ text: 'Everything removed.', ms: 10000, action: { label: 'Undo', onClick: () => actions.replace(before) } }); }}>Yes, remove everything</button>
                <button type="button" className="btn secondary" onClick={() => setSure(false)}>No, keep my cards</button></div></div>}
      </section>
    </div>
  );
}
