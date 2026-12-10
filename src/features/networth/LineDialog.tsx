// Add or edit one line: a name and an amount. Enter saves.
import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { centsToText, parseCents } from '../../lib/goals/calc';
import { newLineId, OWN_EXAMPLES, type Line } from '../../lib/networth/types';

export function LineDialog({ open, kind, line, onClose, onSave, onDelete }: {
  open: boolean; kind: 'own' | 'owe'; line: Line | null; onClose: () => void; onSave: (l: Line) => void; onDelete: (l: Line) => void;
}) {
  const [name, setName] = useState(''); const [amount, setAmount] = useState(''); const [tried, setTried] = useState(false);
  useEffect(() => { if (open) { setTried(false); setName(line?.name ?? ''); setAmount(line ? centsToText(line.cents) : ''); } }, [open, line]);
  const cents = amount.trim() === '' ? null : parseCents(amount, true);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (!name.trim() || cents == null) return;
    onSave({ id: line?.id ?? newLineId(), name: name.trim(), cents });
  };
  const own = kind === 'own';
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="line-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="line-title">{line ? 'Edit' : own ? 'Add what you own' : 'Add what you owe'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField autoFocus label="Name" value={name} onChange={e => setName(e.target.value)} error={tried && !name.trim()} helperText={tried && !name.trim() ? 'Give it a short name.' : ' '} fullWidth autoComplete="off" slotProps={{ htmlInput: { maxLength: 40 } }} />
            {own && !line && <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }} role="group" aria-label="Examples">{OWN_EXAMPLES.map(n => <Chip key={n} label={n} onClick={() => setName(n)} sx={{ minHeight: 40 }} />)}</Stack>}
            <TextField label="Amount" value={amount} onChange={e => setAmount(e.target.value)} error={tried && cents == null} fullWidth autoComplete="off"
              helperText={tried && cents == null ? 'Enter an amount, like 2500.' : ' '} slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
            {line && <Button color="error" onClick={() => onDelete(line)} sx={{ minHeight: 48 }}>Delete</Button>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} sx={{ minHeight: 48 }}>Cancel</Button>
          <Button type="submit" variant="contained" size="large" sx={{ minHeight: 48 }}>Save</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
