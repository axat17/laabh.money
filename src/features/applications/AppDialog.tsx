// Add or edit one card application. Card name is a free-text box with suggestions from the app's cards. Enter saves.
import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, ListText, SearchPick, SelectOption, Stack, Switch, TextField } from '../../ui';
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
    <Dialog open={open} onClose={onClose} aria-labelledby="app-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="app-title">{entry ? 'Edit application' : 'Add application'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} style={{ paddingTop: 8 }}>
            <SearchPick<string> free label="Card" value={name} onChange={setName} error={bad.name} helperText={bad.name ? 'Type or pick a card.' : 'Pick one or type any name'} listLabel="Matching cards"
              found={name.trim() ? cards.map(c => c.name).filter(n => n !== name && n.toLowerCase().includes(name.trim().toLowerCase())).slice(0, 4) : []} keyOf={n => n} onPick={setName} row={n => <ListText primary={n} />} />
            <TextField label="Date you applied" type="date" value={applied} onChange={e => setApplied(e.target.value)} error={bad.applied} fullWidth
              helperText={bad.applied ? 'Enter a real date.' : undefined} />
            <TextField select label="What happened?" value={outcome} onChange={e => setOutcome(e.target.value as Outcome)} fullWidth>
              {(Object.keys(LABEL) as Outcome[]).map(o => <SelectOption key={o} value={o}>{LABEL[o]}</SelectOption>)}
            </TextField>
            {outcome === 'approved' && (
              <TextField label="Date the account was opened (optional)" type="date" value={opened} onChange={e => setOpened(e.target.value)} error={bad.opened} fullWidth
                helperText={bad.opened ? 'Enter a real date.' : 'Leave empty to use the date you applied'} />
            )}
            <TextField label="Note (optional)" value={note} onChange={e => setNote(e.target.value)} fullWidth autoComplete="off" maxLength={200} />
            <Switch checked={personal} onChange={e => setPersonal(e.target.checked)}>{personal ? 'Personal card' : 'Business card (not counted)'}</Switch>
          </Stack>
        </DialogContent>
        <DialogActions style={{ paddingInline: 24, paddingBottom: 16 }}>
          {entry && <Button color="error" onClick={onDelete} style={{ marginRight: 'auto' }}>Delete</Button>}
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained">Save</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
