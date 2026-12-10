// Add or edit one piece of spending. Big amount first, then category, optional note, date. Enter saves.
import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import { isValidYMD, type YMD } from '../../lib/dates';
import { centsToText, parseCents } from '../../lib/budget/calc';
import { newId, type BudgetCategory, type BudgetEntry } from '../../lib/budget/types';

export function SpendDialog({ open, entry, categories, categoryId, date, onClose, onSave }: {
  open: boolean; entry: BudgetEntry | null; categories: BudgetCategory[]; categoryId: string; date: YMD; onClose: () => void; onSave: (e: BudgetEntry) => void;
}) {
  const [amount, setAmount] = useState(''); const [cat, setCat] = useState(categoryId); const [note, setNote] = useState(''); const [day, setDay] = useState(date);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTried(false); setAmount(entry ? centsToText(entry.cents) : ''); setCat(entry?.categoryId ?? categoryId); setNote(entry?.note ?? ''); setDay(entry?.date ?? date);
  }, [open, entry, categoryId, date]);
  const cents = parseCents(amount);
  const amountBad = tried && cents == null;
  const dayBad = tried && !isValidYMD(day);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (cents == null || !isValidYMD(day) || !categories.some(c => c.id === cat)) return;
    onSave({ id: entry?.id ?? newId(), date: day, categoryId: cat, cents, ...(note.trim() ? { note: note.trim() } : {}) });
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="spend-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="spend-title">{entry ? 'Edit spending' : 'Add spending'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField autoFocus label="Amount" value={amount} onChange={e => setAmount(e.target.value)} error={amountBad} fullWidth autoComplete="off"
              helperText={amountBad ? 'Enter an amount above $0, like 12.50.' : ' '}
              slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': 'Amount in dollars', sx: { fontSize: '2rem', fontWeight: 700 } }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
            <TextField select label="Category" value={cat} onChange={e => setCat(e.target.value)} fullWidth>
              {categories.map(c => <MenuItem key={c.id} value={c.id} sx={{ minHeight: 48 }}>{c.name}</MenuItem>)}
            </TextField>
            <TextField label="Note (optional)" value={note} onChange={e => setNote(e.target.value)} fullWidth autoComplete="off" slotProps={{ htmlInput: { maxLength: 80 } }} />
            <TextField type="date" label="Date" value={day} onChange={e => setDay(e.target.value)} error={dayBad} helperText={dayBad ? 'Pick a date.' : undefined} fullWidth slotProps={{ inputLabel: { shrink: true } }} />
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
