// Add or edit one savings goal. In edit mode: add money, or delete. Enter saves.
import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { isValidYMD, type YMD } from '../../lib/dates';
import { centsToText, parseCents } from '../../lib/goals/calc';
import { newGoalId, type Goal } from '../../lib/goals/types';

const money = { startAdornment: <InputAdornment position="start">$</InputAdornment> };

export function GoalDialog({ open, goal, initialName, today, onClose, onSave, onAddMoney, onDelete }: {
  open: boolean; goal: Goal | null; initialName: string; today: YMD; onClose: () => void; onSave: (g: Goal) => void; onAddMoney: (g: Goal, cents: number) => void; onDelete: (g: Goal) => void;
}) {
  const [name, setName] = useState(''); const [target, setTarget] = useState(''); const [saved, setSaved] = useState(''); const [date, setDate] = useState('');
  const [extra, setExtra] = useState(''); const [tried, setTried] = useState(false); const [triedAdd, setTriedAdd] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTried(false); setTriedAdd(false); setExtra('');
    setName(goal?.name ?? initialName); setTarget(goal ? centsToText(goal.targetCents) : ''); setSaved(goal ? centsToText(goal.savedCents) : ''); setDate(goal?.targetDate ?? '');
  }, [open, goal, initialName]);
  const targetC = parseCents(target); const savedC = saved.trim() === '' ? 0 : parseCents(saved, true);
  const nameBad = tried && !name.trim(); const targetBad = tried && targetC == null; const savedBad = tried && savedC == null; const dateBad = tried && date !== '' && !isValidYMD(date);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (!name.trim() || targetC == null || savedC == null || (date !== '' && !isValidYMD(date))) return;
    onSave({ id: goal?.id ?? newGoalId(), name: name.trim(), targetCents: targetC, savedCents: savedC, ...(date ? { targetDate: date } : {}), createdAt: goal?.createdAt ?? today });
  };
  const addMoney = () => {
    const c = parseCents(extra); setTriedAdd(true);
    if (goal && c != null) onAddMoney(goal, c);
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="goal-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="goal-title">{goal ? 'Edit goal' : 'Add goal'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField autoFocus label="What are you saving for?" value={name} onChange={e => setName(e.target.value)} error={nameBad} helperText={nameBad ? 'Give it a short name.' : ' '} fullWidth autoComplete="off" slotProps={{ htmlInput: { maxLength: 40 } }} />
            <TextField label="Goal amount" value={target} onChange={e => setTarget(e.target.value)} error={targetBad} fullWidth autoComplete="off"
              helperText={targetBad ? 'Enter an amount above $0, like 1500.' : ' '} slotProps={{ htmlInput: { inputMode: 'decimal' }, input: money }} />
            <TextField label="Saved so far" value={saved} onChange={e => setSaved(e.target.value)} error={savedBad} fullWidth autoComplete="off"
              helperText={savedBad ? 'Enter $0 or more.' : ' '} slotProps={{ htmlInput: { inputMode: 'decimal' }, input: money }} />
            <TextField type="date" label="Date you want it by (optional)" value={date} onChange={e => setDate(e.target.value)} error={dateBad} helperText={dateBad ? 'Pick a date, or leave it empty.' : undefined} fullWidth slotProps={{ inputLabel: { shrink: true } }} />
            {goal && (
              <>
                <Divider />
                <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                  <TextField label="Add money" value={extra} onChange={e => setExtra(e.target.value)} error={triedAdd && parseCents(extra) == null} fullWidth autoComplete="off"
                    helperText={triedAdd && parseCents(extra) == null ? 'Enter an amount above $0.' : undefined} slotProps={{ htmlInput: { inputMode: 'decimal' }, input: money }} />
                  <Button variant="outlined" onClick={addMoney} sx={{ minHeight: 56, flexShrink: 0 }}>Add</Button>
                </Stack>
                <Button color="error" onClick={() => onDelete(goal)} sx={{ minHeight: 48 }}>Delete this goal</Button>
              </>
            )}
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
