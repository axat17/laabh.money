// Edit one card's four optional fields. Enter saves; Clear removes them.
import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { parseMoney } from '../../lib/due/calc';
import type { DueDetails } from '../../lib/due/types';

const dayOk = (t: string) => t.trim() === '' || (/^\d{1,2}$/.test(t.trim()) && Number(t) >= 1 && Number(t) <= 31);
const moneyOk = (t: string, zero: boolean) => t.trim() === '' || parseMoney(t, zero) != null;
const cents = (c?: number) => c == null ? '' : String(c / 100);

export function DueDialog({ name, details, onClose, onSave, onClear }: {
  name: string | null; details: DueDetails; onClose: () => void; onSave: (d: DueDetails) => void; onClear: () => void;
}) {
  const open = name != null;
  const [limit, setLimit] = useState(''); const [balance, setBalance] = useState(''); const [closing, setClosing] = useState(''); const [due, setDue] = useState('');
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTried(false); setLimit(cents(details.limitCents)); setBalance(cents(details.balanceCents));
    setClosing(details.closingDay ? String(details.closingDay) : ''); setDue(details.dueDay ? String(details.dueDay) : '');
  }, [open, details]);
  const bad = { limit: tried && !moneyOk(limit, false), balance: tried && !moneyOk(balance, true), closing: tried && !dayOk(closing), due: tried && !dayOk(due) };
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (!moneyOk(limit, false) || !moneyOk(balance, true) || !dayOk(closing) || !dayOk(due)) return;
    const out: DueDetails = {};
    if (limit.trim()) out.limitCents = parseMoney(limit, false)!;
    if (balance.trim()) out.balanceCents = parseMoney(balance, true)!;
    if (closing.trim()) out.closingDay = Number(closing);
    if (due.trim()) out.dueDay = Number(due);
    onSave(out);
  };
  const money = (label: string, v: string, set: (s: string) => void, err: boolean) => (
    <TextField label={label} value={v} onChange={e => set(e.target.value)} error={err} fullWidth autoComplete="off" helperText={err ? 'Enter an amount like 5000 or 1250.50.' : undefined}
      slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
  );
  const day = (label: string, v: string, set: (s: string) => void, err: boolean) => (
    <TextField label={label} value={v} onChange={e => set(e.target.value)} error={err} fullWidth autoComplete="off" helperText={err ? 'Enter a day from 1 to 31.' : 'Day of the month, 1 to 31'}
      slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 2 } }} />
  );
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="due-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="due-title">{name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {money('Card limit (optional)', limit, setLimit, bad.limit)}
            {money('Balance now (optional)', balance, setBalance, bad.balance)}
            {day('Statement closing day (optional)', closing, setClosing, bad.closing)}
            {day('Payment due day (optional)', due, setDue, bad.due)}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="error" onClick={onClear} sx={{ minHeight: 48, mr: 'auto' }}>Clear</Button>
          <Button onClick={onClose} sx={{ minHeight: 48 }}>Cancel</Button>
          <Button type="submit" variant="contained" sx={{ minHeight: 48 }}>Save</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
