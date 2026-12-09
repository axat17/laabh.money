import { useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Flex, Input, Modal, Typography } from '../components/kit';
import { Copy, Download, FolderOpen, Link2, Trash2 } from 'lucide-react';
import { Page, useToast } from '../components/common';
import { PageHeader, TileIcon } from '../components/blocks';
import { downloadText, plural } from '../lib/format';
import { shareUrl } from '../lib/store';
import { useWallet } from '../lib/useWallet';

function Action({ icon, title, text, children }: { icon: typeof Link2; title: string; text: string; children: React.ReactNode }) {
  return (
    <Card>
      <Flex gap={16} align="flex-start">
        <TileIcon icon={icon} size={40} />
        <Flex vertical gap={8} align="flex-start" style={{ flex: 1, minWidth: 0 }}>
          <Typography.Title level={2} style={{ margin: 0, fontSize: 16 }}>{title}</Typography.Title>
          <Typography.Text type="secondary">{text}</Typography.Text>
          {children}
        </Flex>
      </Flex>
    </Card>
  );
}

export default function BackupPage() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState('');
  const [sure, setSure] = useState(false);
  const [withDebts, setWithDebts] = useState(false); // "Include my debts": off unless the person ticks it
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
    <Page narrow>
      <PageHeader title="Save or move my cards" what="Your cards are saved on this device only. No account needed. To keep them safe or use them on another phone:" />
      {!has && <Alert type="info" showIcon title="You haven’t added any cards yet. You can still open a backup file you saved before." />}
      <Action icon={Link2} title="Send to my other phone" text="Open this secret link on any phone or computer to get your cards back. Only share it with people you trust.">
        <Button type="primary" icon={<Copy size={16} aria-hidden="true" />} onClick={copy} disabled={!has}>Copy my secret link</Button>
        {link && <Flex vertical gap={4} style={{ width: '100%' }}><label htmlFor="link">Your link</label><Input.TextArea id="link" readOnly rows={3} value={link} onFocus={e => e.target.select()} /></Flex>}
      </Action>
      <Action icon={Download} title="Save a backup" text="Saves a small file with your cards. Keep it in your email or cloud drive.">
        <Button icon={<Download size={16} aria-hidden="true" />} disabled={!has && !wallet.debts?.length} onClick={() => downloadText('perkpilot-my-cards.json', actions.exportJson({ includeDebts: withDebts }), 'application/json')}>Download a backup file</Button>
        {!!wallet.debts?.length && <Checkbox checked={withDebts} onChange={e => setWithDebts(e.target.checked)}>Include my debts</Checkbox>}
        {!!wallet.debts?.length && <Typography.Text type="secondary">Your debts are never sent anywhere. They only go in the file if you tick this box.</Typography.Text>}
      </Action>
      <Action icon={FolderOpen} title="Open my backup" text="Pick a backup file you saved before. Your cards come back.">
        <Button icon={<FolderOpen size={16} aria-hidden="true" />} onClick={() => file.current?.click()}>Open a backup file</Button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={e => open(e.target.files?.[0])} />
      </Action>
      <Action icon={Trash2} title="Start over" text="Removes all your cards and ticks from this device.">
        <Button danger icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => setSure(true)} disabled={!has}>Remove everything</Button>
      </Action>
      <Modal open={sure} onCancel={() => setSure(false)} title="Remove everything?" centered width={440} closable={{ 'aria-label': 'Close' }}
        footer={<Flex vertical gap={8}><Button danger type="primary" block onClick={clear}>Yes, remove everything</Button><Button block onClick={() => setSure(false)}>No, keep my cards</Button></Flex>}>
        <Typography.Paragraph type="secondary">This removes all your cards and ticks from this device. You can undo it right after.</Typography.Paragraph>
      </Modal>
    </Page>
  );
}
