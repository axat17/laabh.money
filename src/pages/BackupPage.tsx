import { useRef, useState, type ReactNode } from 'react';
import { Alert, Button, Card, CardContent, Checkbox, Dialog, DialogActions, DialogContent, DialogText, DialogTitle, Stack, Text, TextField } from '../ui';
import { CopyIcon, DeleteIcon, DownloadIcon, FolderIcon } from '../ui/icons';
import { Page, PageHeader, useToast } from '../components/common';
import { downloadText, plural } from '../lib/format';
import { shareUrl } from '../lib/store';
import { readTools, restoreTools, toolLabels, toolsIn, withTools } from '../lib/toolBackup';
import { useWallet } from '../lib/useWallet';

function Action({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent>
        <Text variant="h2" component="h2">{title}</Text>
        <Text color="secondary" style={{ marginTop: 4 }}>{text}</Text>
        <Stack spacing={1.5} style={{ marginTop: 16, alignItems: 'flex-start' }}>{children}</Stack>
      </CardContent>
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
  const [tools, setTools] = useState(readTools);
  const [withToolData, setWithToolData] = useState(false); // "Include my money tools": off unless the person ticks it
  const names = toolLabels(tools);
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
    const text = await f.text();
    const r = actions.importJson(text);
    if (r.ok) {
      const data = toolsIn(text);
      const t = restoreTools(data);
      setTools(readTools());
      const also = toolLabels(data);
      toast({
        text: t.ok ? `Opened your backup (${[plural(r.wallet.cardIds.length, 'card'), ...also].join(', ')})` : 'Your cards are back, but this browser would not save your money tools.', tone: 'success',
        action: { label: 'Undo', onClick: () => { actions.replace(before); restoreTools(t.before); setTools(readTools()); } },
      });
    }
    else toast({ text: 'That file isn’t a PerkPilot backup, so nothing changed.' });
    if (file.current) file.current.value = '';
  };
  const clear = () => { const before = wallet; actions.clear(); setSure(false); toast({ text: 'Everything removed.', ms: 10000, action: { label: 'Undo', onClick: () => actions.replace(before) } }); };
  return (
    <Page narrow>
      <PageHeader title="Save or move my cards" what="Your cards are saved on this device only. No account needed. To keep them safe or use them on another phone:" />
      {!has && <Alert severity="info">You haven’t added any cards yet. You can still open a backup file you saved before.</Alert>}
      <Action title="Send to my other phone" text="Open this secret link on any phone or computer to get your cards back. Only share it with people you trust.">
        <Button variant="contained" startIcon={<CopyIcon />} onClick={copy} disabled={!has}>Copy my secret link</Button>
        {link && <TextField id="link" label="Your link" multiline minRows={3} value={link} readOnly style={{ width: '100%' }} />}
      </Action>
      <Action title="Save a backup" text="Saves a small file with your cards. Keep it in your email or cloud drive.">
        <Button variant="outlined" startIcon={<DownloadIcon />} disabled={!has && !wallet.debts?.length && !names.length} onClick={() => downloadText('perkpilot-my-cards.json', withTools(actions.exportJson({ includeDebts: withDebts }), withToolData ? readTools() : {}), 'application/json')}>Download a backup file</Button>
        {!!wallet.debts?.length && <>
          <Checkbox checked={withDebts} onChange={e => setWithDebts(e.target.checked)}>Include my debts</Checkbox>
          <Text variant="body2" color="secondary">Your debts are never sent anywhere. They only go in the file if you tick this box.</Text>
        </>}
        {names.length > 0 && <>
          <Checkbox checked={withToolData} onChange={e => setWithToolData(e.target.checked)}>Include my money tools</Checkbox>
          <Text variant="body2" color="secondary">{`This adds your ${names.join(', ').replace(/, ([^,]*)$/, ' and $1')}. They stay on this device unless you tick this box.`}</Text>
        </>}
      </Action>
      <Action title="Open my backup" text="Pick a backup file you saved before. Your cards come back, and your money tools too if you put them in the file.">
        <Button variant="outlined" startIcon={<FolderIcon />} onClick={() => file.current?.click()}>Open a backup file</Button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={e => open(e.target.files?.[0])} />
      </Action>
      <Action title="Start over" text="Removes all your cards and ticks from this device. Your budget and other money tools stay.">
        <Button variant="outlined" color="error" startIcon={<DeleteIcon />} onClick={() => setSure(true)} disabled={!has}>Remove everything</Button>
      </Action>
      <Dialog open={sure} onClose={() => setSure(false)} aria-labelledby="sure-title">
        <DialogTitle id="sure-title">Remove everything?</DialogTitle>
        <DialogContent><DialogText>This removes all your cards and ticks from this device. You can undo it right after.</DialogText></DialogContent>
        <DialogActions>
          <Button onClick={() => setSure(false)}>No, keep my cards</Button>
          <Button variant="contained" color="error" onClick={clear}>Yes, remove everything</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}
