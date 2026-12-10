// Add or edit one card application. Card name is a free-text box with suggestions from the app's cards. Enter saves.
import { useEffect, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { isValidYMD, type YMD } from '../../lib/dates';
import { newId, type Application, type Outcome } from '../../lib/applications/types';

export interface CardOption { id: string; name: string }
const LABEL: Record<Outcome, string> = { approved: 'Approved', declined: 'Declined', pending: 'Pending' };

export function AppDialog({ open, entry, cards, today, onClose, onSave, onDelete }: {
  open: boolean; entry: Application | null; cards: CardOption[]; today: YMD; onClose: () => void; onSave: (a: Application) => void; onDelete: () => void;
}) {
  const [name, setName] = useState(''); const [applied, setApplied] = useState(today); const [outcome, setOutcome] = useState<Outcome>('approved');
  const [opened, setOpened] = useState(''); const [note, setNote] = useState(''); const [personal, setPersonal] = useState(true);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTried(false); setName(entry?.name ?? ''); setApplied(entry?.applied ?? today); setOutcome(entry?.outcome ?? 'approved');
    setOpened(entry?.opened ?? ''); setNote(entry?.note ?? ''); setPersonal(entry?.personal ?? true);
  }, [open, entry, today]);
  const bad = { name: tried && !name.trim(), applied: tried && !isValidYMD(applied), opened: tried && opened !== '' && !isValidYMD(opened) };
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (!name.trim() || !isValidYMD(applied) || (opened !== '' && !isValidYMD(opened))) return;
    const match = cards.find(c => c.name === name.trim());
    onSave({
      id: entry?.id ?? newId(), name: name.trim().slice(0, 80), applied, outcome, personal,
      ...(match ? { cardId: match.id } : {}),
      ...(outcome === 'approved' ? { opened: opened || applied } : {}),
      ...(note.trim() ? { note: note.trim().slice(0, 200) } : {}),
    });
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="app-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="app-title">{entry ? 'Edit application' : 'Add application'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Autocomplete freeSolo options={cards.map(c => c.name)} inputValue={name} onInputChange={(_, v) => setName(v)}
              renderInput={p => <TextField {...p} label="Card" error={bad.name} helperText={bad.name ? 'Type or pick a card.' : 'Pick one or type any name'} autoComplete="off" />} />
            <TextField label="Date you applied" type="date" value={applied} onChange={e => setApplied(e.target.value)} error={bad.applied} fullWidth
              helperText={bad.applied ? 'Enter a real date.' : undefined} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField select label="What happened?" value={outcome} onChange={e => setOutcome(e.target.value as Outcome)} fullWidth>
              {(Object.keys(LABEL) as Outcome[]).map(o => <MenuItem key={o} value={o}>{LABEL[o]}</MenuItem>)}
            </TextField>
            {outcome === 'approved' && (
              <TextField label="Date the account was opened (optional)" type="date" value={opened} onChange={e => setOpened(e.target.value)} error={bad.opened} fullWidth
                helperText={bad.opened ? 'Enter a real date.' : 'Leave empty to use the date you applied'} slotProps={{ inputLabel: { shrink: true } }} />
            )}
            <TextField label="Note (optional)" value={note} onChange={e => setNote(e.target.value)} fullWidth autoComplete="off" slotProps={{ htmlInput: { maxLength: 200 } }} />
            <FormControlLabel control={<Switch checked={personal} onChange={e => setPersonal(e.target.checked)} />} label={personal ? 'Personal card' : 'Business card (not counted)'} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {entry && <Button color="error" onClick={onDelete} sx={{ minHeight: 48, mr: 'auto' }}>Delete</Button>}
          <Button onClick={onClose} sx={{ minHeight: 48 }}>Cancel</Button>
          <Button type="submit" variant="contained" sx={{ minHeight: 48 }}>Save</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
