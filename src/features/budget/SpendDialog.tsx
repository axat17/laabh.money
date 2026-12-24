// Add or edit one piece of spending. Big amount first, then category, optional note, date. Enter saves.
import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, SelectOption, Stack, TextField } from '../../ui';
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
    <Dialog open={open} onClose={onClose} aria-labelledby="spend-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="spend-title">{entry ? 'Edit spending' : 'Add spending'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} style={{ paddingTop: 8 }}>
            <TextField autoFocus label="Amount" value={amount} onChange={e => setAmount(e.target.value)} error={amountBad} fullWidth autoComplete="off"
              helperText={amountBad ? 'Enter an amount above $0, like 12.50.' : ' '}
              inputMode={'decimal'} aria-label={'Amount in dollars'} start="$" />
            <TextField select label="Category" value={cat} onChange={e => setCat(e.target.value)} fullWidth>
              {categories.map(c => <SelectOption key={c.id} value={c.id}>{c.name}</SelectOption>)}
            </TextField>
            <TextField label="Note (optional)" value={note} onChange={e => setNote(e.target.value)} fullWidth autoComplete="off" maxLength={80} />
            <TextField type="date" label="Date" value={day} onChange={e => setDay(e.target.value)} error={dayBad} helperText={dayBad ? 'Pick a date.' : undefined} fullWidth />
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
