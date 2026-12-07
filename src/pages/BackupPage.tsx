import { useRef, useState } from 'react';
import { Copy, Download, FolderOpen, Link2, Trash2 } from 'lucide-react';
import { downloadText, plural } from '../lib/format';
import { shareUrl } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { Button } from '../ui/Button';
import { Callout } from '../ui/Callout';
import { IconTile } from '../ui/icons';
import { PageHeader } from '../ui/PageHeader';
import { Dialog } from '../ui/Sheet';
import { Surface } from '../ui/Surface';
import { useToast } from '../ui/Toast';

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
    try { await navigator.clipboard.writeText(url); toast({ text: 'Link copied. Keep it somewhere safe.', tone: 'success' }); }
    catch { toast({ text: 'Copy the link shown below.' }); }
  };
  const open = async (f: File | undefined) => {
    if (!f) return;
    const before = wallet;
    const r = actions.importJson(await f.text());
    if (r.ok) toast({ text: `Opened your backup (${plural(r.wallet.cardIds.length, 'card')})`, tone: 'success', action: { label: 'Undo', onClick: () => actions.replace(before) } });
    else toast({ text: 'That file isn’t a Laabh backup, so nothing changed.' });
    if (file.current) file.current.value = '';
  };
  const clear = () => { const before = wallet; actions.clear(); setSure(false); toast({ text: 'Everything removed.', ms: 10000, action: { label: 'Undo', onClick: () => actions.replace(before) } }); };
  return (
    <div className="page page-narrow">
      <PageHeader title="Save or move my cards" what="Your cards are saved on this device only. No account needed. To keep them safe or use them on another phone:" />
      {!has && <Callout tone="info">You haven’t added any cards yet. You can still open a backup file you saved before.</Callout>}
      <Surface className="bk-card">
        <div className="bk-row">
          <IconTile icon={Link2} tint="indigo" size={48} />
          <div className="grow">
            <h2 className="bk-h">Send to my other phone</h2>
            <p className="muted">Open this secret link on any phone or computer to get your cards back. Only share it with people you trust.</p>
            <Button size="lg" icon={<Copy />} onClick={copy} disabled={!has}>Copy my secret link</Button>
            {link && <div className="bk-link"><label htmlFor="link" className="field-label">Your link</label><textarea id="link" readOnly rows={3} value={link} onFocus={e => e.target.select()} /></div>}
          </div>
        </div>
      </Surface>
      <div className="bk-pair">
        <Surface className="bk-card">
          <div className="bk-row">
            <IconTile icon={Download} tint="green" size={48} />
            <div className="grow">
              <h2 className="bk-h">Save a backup</h2>
              <p className="muted">Saves a small file with your cards. Keep it in your email or cloud drive.</p>
              <Button variant="secondary" icon={<Download />} disabled={!has} onClick={() => downloadText('laabh-my-cards.json', actions.exportJson(), 'application/json')}>Download a backup file</Button>
            </div>
          </div>
        </Surface>
        <Surface className="bk-card">
          <div className="bk-row">
            <IconTile icon={FolderOpen} tint="sky" size={48} />
            <div className="grow">
              <h2 className="bk-h">Open my backup</h2>
              <p className="muted">Pick a backup file you saved before. Your cards come back.</p>
              <Button variant="secondary" icon={<FolderOpen />} onClick={() => file.current?.click()}>Open a backup file</Button>
              <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={e => open(e.target.files?.[0])} />
            </div>
          </div>
        </Surface>
      </div>
      <Surface tone="sunken" className="bk-danger">
        <div className="bk-row">
          <div className="grow"><h2 className="bk-h">Start over</h2><p className="muted">Removes all your cards and ticks from this device.</p></div>
          <Button variant="danger" icon={<Trash2 />} onClick={() => setSure(true)} disabled={!has}>Remove everything</Button>
        </div>
      </Surface>
      <Dialog open={sure} onClose={() => setSure(false)} role="alertdialog" size="sm" title="Remove everything?"
        description="This removes all your cards and ticks from this device. You can undo it right after."
        footer={<><Button variant="danger" wide onClick={clear}>Yes, remove everything</Button><Button variant="secondary" wide onClick={() => setSure(false)}>No, keep my cards</Button></>} />
    </div>
  );
}
