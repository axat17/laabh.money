import { useRef, useState } from 'react';
import { Button, Input, Modal } from 'antd';
import { Copy, Download, FolderOpen, Link2, Trash2 } from 'lucide-react';
import { downloadText, plural } from '../lib/format';
import { shareUrl } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { IconTile } from '../ui/icons';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';
import { useToast } from '../kit/toast';
import { Alert } from 'antd';

export default function BackupPage() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState('');
  const [sure, setSure] = useState(false);
  const has = wallet.cardIds.length > 0;
  const copy = async () => {
    const url = shareUrl(wallet, window.location);
    setLink(url);
    try { await navigator.clipboard.writeText(url); toast({ text: 'Link copied. Keep it somewhere safe.', tone: 'success' }); }
    catch { toast({ text: 'Copy the link shown below.' }); }
  };
  const open = async (f: File | undefined) => {
    if (!f) return;
    const before = wallet;
    const r = actions.importJson(await f.text());
    if (r.ok) toast({ text: `Opened your backup (${plural(r.wallet.cardIds.length, 'card')})`, tone: 'success', action: { label: 'Undo', onClick: () => actions.replace(before) } });
    else toast({ text: 'That file isn’t a PerkPilot backup, so nothing changed.' });
    if (file.current) file.current.value = '';
  };
  const clear = () => { const before = wallet; actions.clear(); setSure(false); toast({ text: 'Everything removed.', ms: 10000, action: { label: 'Undo', onClick: () => actions.replace(before) } }); };
  return (
    <div className="page page-narrow">
      <PageHeader title="Save or move my cards" what="Your cards are saved on this device only. No account needed. To keep them safe or use them on another phone:" />
      {!has && <Alert type="info" showIcon title="You haven’t added any cards yet. You can still open a backup file you saved before." />}
      <Panel className="bk-card">
        <div className="bk-row">
          <IconTile icon={Link2} tint="amber" size={48} />
          <div className="grow">
            <h2 className="pp-panel-title">Send to my other phone</h2>
            <p className="pp-muted">Open this secret link on any phone or computer to get your cards back. Only share it with people you trust.</p>
            <Button type="primary" size="large" icon={<Copy size={18} aria-hidden="true" />} onClick={copy} disabled={!has}>Copy my secret link</Button>
            {link && <div className="bk-link"><label htmlFor="link" className="pp-field-label">Your link</label><Input.TextArea id="link" readOnly rows={3} value={link} onFocus={e => e.target.select()} /></div>}
          </div>
        </div>
      </Panel>
      <div className="bk-pair">
        <Panel className="bk-card">
          <div className="bk-row">
            <IconTile icon={Download} tint="green" size={48} />
            <div className="grow">
              <h2 className="pp-panel-title">Save a backup</h2>
              <p className="pp-muted">Saves a small file with your cards. Keep it in your email or cloud drive.</p>
              <Button size="large" icon={<Download size={18} aria-hidden="true" />} disabled={!has} onClick={() => downloadText('perkpilot-my-cards.json', actions.exportJson(), 'application/json')}>Download a backup file</Button>
            </div>
          </div>
        </Panel>
        <Panel className="bk-card">
          <div className="bk-row">
            <IconTile icon={FolderOpen} tint="sky" size={48} />
            <div className="grow">
              <h2 className="pp-panel-title">Open my backup</h2>
              <p className="pp-muted">Pick a backup file you saved before. Your cards come back.</p>
              <Button size="large" icon={<FolderOpen size={18} aria-hidden="true" />} onClick={() => file.current?.click()}>Open a backup file</Button>
              <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={e => open(e.target.files?.[0])} />
            </div>
          </div>
        </Panel>
      </div>
      <Panel tone="soft" className="bk-danger">
        <div className="bk-row">
          <div className="grow"><h2 className="pp-panel-title">Start over</h2><p className="pp-muted">Removes all your cards and ticks from this device.</p></div>
          <Button danger size="large" icon={<Trash2 size={18} aria-hidden="true" />} onClick={() => setSure(true)} disabled={!has}>Remove everything</Button>
        </div>
      </Panel>
      <Modal open={sure} onCancel={() => setSure(false)} title="Remove everything?" centered width={440} closable={{ 'aria-label': 'Close' }}
        footer={<div className="pp-sheet-foot"><Button danger type="primary" size="large" block onClick={clear}>Yes, remove everything</Button><Button size="large" block onClick={() => setSure(false)}>No, keep my cards</Button></div>}>
        <p className="pp-sheet-desc">This removes all your cards and ticks from this device. You can undo it right after.</p>
      </Modal>
    </div>
  );
}
