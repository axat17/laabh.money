import { useCallback, useState } from 'react';
import { Alert, Button, Chip, List, ListButton, ListItem, Progress, Stack, Text } from '../../ui';
import { AddIcon } from '../../ui/icons';
import { EmptyState, Page, PageHeader, useToast } from '../../components/common';
import { goalStatus, progressPercent, suggestion } from '../../lib/goals/calc';
import { readGoals, writeGoals } from '../../lib/goals/store';
import { EXAMPLE_NAMES, MAX_GOALS, MAX_CENTS, type Goal, type GoalsState } from '../../lib/goals/types';
import { monthName, parseYMD } from '../../lib/dates';
import { usd } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { GoalDialog } from './GoalDialog';

const cash = (cents: number) => usd(Math.trunc(cents) / 100, cents % 100 ? 2 : 0);
const STATUS = { done: ['Done', 'success.main'], 'on-track': ['On track', 'success.main'], behind: ['Behind', 'warning.main'] } as const;
const monthYear = (d: string) => { const [y, m] = parseYMD(d); return `${monthName(m)} ${y}`; };

export default function GoalsPage() {
  const today = useToday();
  const toast = useToast();
  const [state, setState] = useState<GoalsState>(() => readGoals());
  const [saved, setSaved] = useState(true);
  const [dlg, setDlg] = useState<{ goal: Goal | null; name: string } | null>(null);
  const commit = useCallback((next: GoalsState) => { setState(next); setSaved(writeGoals(next)); }, []);
  const replace = (g: Goal) => state.goals.map(x => (x.id === g.id ? g : x));

  const save = (g: Goal) => {
    const exists = state.goals.some(x => x.id === g.id);
    commit({ ...state, goals: exists ? replace(g) : [...state.goals, g] });
    setDlg(null); toast({ text: exists ? 'Saved.' : 'Goal added.', tone: 'success', ms: 3000 });
  };
  const addMoney = (g: Goal, cents: number) => {
    const next = { ...g, savedCents: Math.min(MAX_CENTS, g.savedCents + cents) };
    commit({ ...state, goals: replace(next) }); setDlg(null);
    toast({ text: `Added ${cash(cents)} to ${g.name}.`, ms: 10000, action: { label: 'Undo', onClick: () => setState(s => { const n = { ...s, goals: s.goals.map(x => (x.id === g.id ? g : x)) }; setSaved(writeGoals(n)); return n; }) } });
  };
  const remove = (g: Goal) => {
    commit({ ...state, goals: state.goals.filter(x => x.id !== g.id) }); setDlg(null);
    toast({ text: `Deleted ${g.name}.`, ms: 10000, action: { label: 'Undo', onClick: () => setState(s => { const n = { ...s, goals: [...s.goals, g] }; setSaved(writeGoals(n)); return n; }) } });
  };
  const add = (name = '') => setDlg({ goal: null, name });
  const dialog = <GoalDialog open={!!dlg} goal={dlg?.goal ?? null} initialName={dlg?.name ?? ''} today={today} onClose={() => setDlg(null)} onSave={save} onAddMoney={addMoney} onDelete={remove} />;
  const header = <PageHeader title="Savings goals" what="Pick something to save for and see how you’re doing. It stays on this device." />;

  if (state.goals.length === 0) return (
    <Page narrow>{header}
      <EmptyState title="No goals yet" action={<Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => add()}>Add goal</Button>}>
        Save for something specific, like an emergency fund or a trip.
      </EmptyState>
      <Stack direction="row" spacing={1} style={{ flexWrap: 'wrap' }} role="group" aria-label="Example goals">
        {EXAMPLE_NAMES.map(n => <Chip key={n} label={n} onClick={() => add(n)} />)}
      </Stack>
      <Text variant="body2" color="secondary">Estimates for your own planning. Not financial advice.</Text>
      {dialog}
    </Page>
  );

  return (
    <Page narrow>
      {header}
      {!saved && <Alert severity="warning">This browser would not save your goals. Don’t close this tab, or they will be lost.</Alert>}
      <Button variant="contained" size="large" fullWidth startIcon={<AddIcon />} onClick={() => add()} disabled={state.goals.length >= MAX_GOALS}>Add goal</Button>
      <List aria-label="Goals">
        {state.goals.map(g => {
          const st = goalStatus(g, today); const tip = suggestion(g, today); const pct = progressPercent(g);
          return (
            <ListItem key={g.id} flush divider>
              <ListButton data-testid="goal-row" onClick={() => setDlg({ goal: g, name: '' })} style={{ minHeight: 64, paddingBlock: 16 }} aria-label={`${g.name}, ${cash(g.savedCents)} of ${cash(g.targetCents)}. Open`}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={2} style={{ justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: 600, minWidth: 0 }}>{g.name}</Text>
                    {st && <Text style={{ color: STATUS[st][1], fontWeight: 600, flexShrink: 0 }}>{STATUS[st][0]}</Text>}
                  </Stack>
                  <Text style={{ fontWeight: 700 }}>{cash(g.savedCents)} of {cash(g.targetCents)}</Text>
                  <Progress value={pct} color={st === 'behind' ? 'warning' : 'primary'} aria-label={`${g.name}: ${pct}% saved`} style={{ height: 8 }} />
                  {tip && g.targetDate && <Text variant="body2" color="secondary">Save about {cash(tip.cents)} a month to get there by {monthYear(g.targetDate)}</Text>}
                </Stack>
              </ListButton>
            </ListItem>
          );
        })}
      </List>
      <Text variant="body2" color="secondary">Estimates for your own planning. Not financial advice.</Text>
      {dialog}
    </Page>
  );
}
