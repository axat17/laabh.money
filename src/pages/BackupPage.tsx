import { useRef, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CopyIcon from '@mui/icons-material/ContentCopy';
import DownloadIcon from '@mui/icons-material/Download';
import FolderIcon from '@mui/icons-material/FolderOpen';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import { Page, PageHeader, useToast } from '../components/common';
import { downloadText, plural } from '../lib/format';
import { shareUrl } from '../lib/store';
import { readTools, restoreTools, toolLabels, toolsIn, withTools } from '../lib/toolBackup';
import { useWallet } from '../lib/useWallet';

function Action({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="h2" component="h2">{title}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>{text}</Typography>
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2, flexWrap: 'wrap', gap: 1 }}>{children}</CardActions>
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
        {link && <TextField id="link" label="Your link" multiline minRows={3} value={link} onFocus={e => e.target.select()} slotProps={{ input: { readOnly: true } }} />}
      </Action>
      <Action title="Save a backup" text="Saves a small file with your cards. Keep it in your email or cloud drive.">
        <Button variant="outlined" startIcon={<DownloadIcon />} disabled={!has && !wallet.debts?.length && !names.length} onClick={() => downloadText('perkpilot-my-cards.json', withTools(actions.exportJson({ includeDebts: withDebts }), withToolData ? readTools() : {}), 'application/json')}>Download a backup file</Button>
        {!!wallet.debts?.length && <>
          <FormControlLabel control={<Checkbox checked={withDebts} onChange={e => setWithDebts(e.target.checked)} />} label="Include my debts" />
          <Typography variant="body2" color="text.secondary">Your debts are never sent anywhere. They only go in the file if you tick this box.</Typography>
        </>}
        {names.length > 0 && <>
          <FormControlLabel control={<Checkbox checked={withToolData} onChange={e => setWithToolData(e.target.checked)} />} label="Include my money tools" />
          <Typography variant="body2" color="text.secondary">{`This adds your ${names.join(', ').replace(/, ([^,]*)$/, ' and $1')}. They stay on this device unless you tick this box.`}</Typography>
        </>}
      </Action>
      <Action title="Open my backup" text="Pick a backup file you saved before. Your cards come back, and your money tools too if you put them in the file.">
        <Button variant="outlined" startIcon={<FolderIcon />} onClick={() => file.current?.click()}>Open a backup file</Button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={e => open(e.target.files?.[0])} />
      </Action>
      <Action title="Start over" text="Removes all your cards and ticks from this device. Your budget and other money tools stay.">
        <Button variant="outlined" color="error" startIcon={<DeleteIcon />} onClick={() => setSure(true)} disabled={!has}>Remove everything</Button>
      </Action>
      <Dialog open={sure} onClose={() => setSure(false)} aria-labelledby="sure-title" fullWidth maxWidth="xs">
        <DialogTitle id="sure-title">Remove everything?</DialogTitle>
        <DialogContent><DialogContentText>This removes all your cards and ticks from this device. You can undo it right after.</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setSure(false)}>No, keep my cards</Button>
          <Button variant="contained" color="error" onClick={clear}>Yes, remove everything</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}
