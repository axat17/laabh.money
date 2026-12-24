// Add or edit one line: a name and an amount. Enter saves.
import { useEffect, useState } from 'react';
import { Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '../../ui';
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
    <Dialog open={open} onClose={onClose} aria-labelledby="line-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="line-title">{line ? 'Edit' : own ? 'Add what you own' : 'Add what you owe'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} style={{ paddingTop: 8 }}>
            <TextField autoFocus label="Name" value={name} onChange={e => setName(e.target.value)} error={tried && !name.trim()} helperText={tried && !name.trim() ? 'Give it a short name.' : ' '} fullWidth autoComplete="off" maxLength={40} />
            {own && !line && <Stack direction="row" spacing={1} style={{ flexWrap: 'wrap' }} role="group" aria-label="Examples">{OWN_EXAMPLES.map(n => <Chip key={n} label={n} onClick={() => setName(n)} />)}</Stack>}
            <TextField label="Amount" value={amount} onChange={e => setAmount(e.target.value)} error={tried && cents == null} fullWidth autoComplete="off"
              helperText={tried && cents == null ? 'Enter an amount, like 2500.' : ' '} inputMode={'decimal'} start="$" />
            {line && <Button color="error" onClick={() => onDelete(line)}>Delete</Button>}
          </Stack>
        </DialogContent>
        <DialogActions style={{ paddingInline: 24, paddingBottom: 16 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" size="large">Save</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
