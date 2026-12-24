import { useCallback, useMemo, useState } from 'react';
import { Alert, Box, Button, IconButton, List, ListButton, ListItem, Progress, Stack, Text } from '../../ui';
import { AddIcon, ArrowBackIcon, ChevronLeftIcon, ChevronRightIcon, DeleteIcon } from '../../ui/icons';
import { EmptyState, Page, PageHeader, useToast } from '../../components/common';
import { useOwnedCards, useValuationCtx } from '../../components/walletUi';
import { defaultDate, monthOf, parseMonth, shiftMonth, summarize, type CategoryRow, type Status } from '../../lib/budget/calc';
import { readBudget, writeBudget } from '../../lib/budget/store';
import type { BudgetEntry, BudgetState } from '../../lib/budget/types';
import { prettyDate, monthName } from '../../lib/dates';
import { rankCards } from '../../lib/earn';
import { usd } from '../../lib/format';
import { shortName } from '../../lib/plain';
import { useToday } from '../../lib/useToday';
import { BudgetSetup } from './BudgetSetup';
import { SpendDialog } from './SpendDialog';

const cash = (cents: number) => usd(Math.trunc(cents) / 100, cents % 100 ? 2 : 0);
const COLOR = { ok: 'primary', almost: 'warning', over: 'error' } as const;
const TEXT = { ok: 'text.secondary', almost: 'warning.main', over: 'error.main' } as const;

function Bar({ ratio, status, label }: { ratio: number; status: Status; label: string }) {
  return <Progress value={Math.min(100, ratio * 100)} color={COLOR[status]} aria-label={label} style={{ height: 8 }} />;
}
const note = (status: Status, over: number) => status === 'over' ? `Over by ${cash(over)}` : status === 'almost' ? 'Almost used up' : '';

export default function BudgetPage() {
  const today = useToday();
  const toast = useToast();
  const [state, setState] = useState<BudgetState>(() => readBudget());
  const [month, setMonth] = useState(monthOf(today));
  const [setup, setSetup] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dlg, setDlg] = useState<{ entry: BudgetEntry | null; categoryId: string } | null>(null);
  const [saved, setSaved] = useState(true);
  const commit = useCallback((next: BudgetState) => { setState(next); setSaved(writeBudget(next)); }, []);
  const sum = useMemo(() => summarize(state, month), [state, month]);
  const [y, m] = parseMonth(month);
  const header = <PageHeader title="Budget" what="Plan your month, then add spending as you go. It stays on this device." />;

  if (setup) return <BudgetSetup state={state} onSave={s => { commit(s); setSetup(false); }} onCancel={state.categories.length ? () => setSetup(false) : undefined} />;
  if (state.categories.length === 0) return (
    <Page narrow>{header}
      <EmptyState title="No budget yet" action={<Button variant="contained" size="large" onClick={() => setSetup(true)}>Set up budget</Button>}>
        Set how much you want to spend each month. Then add spending as you go.
      </EmptyState>
    </Page>
  );

  const open: CategoryRow | undefined = sum.rows.find(r => r.category.id === openId);
  const save = (e: BudgetEntry) => {
    const exists = state.entries.some(x => x.id === e.id);
    commit({ ...state, entries: exists ? state.entries.map(x => (x.id === e.id ? e : x)) : [...state.entries, e] });
    setDlg(null); toast({ text: exists ? 'Saved.' : 'Added.', tone: 'success', ms: 3000 });
    if (monthOf(e.date) !== month) setMonth(monthOf(e.date));
  };
  const remove = (e: BudgetEntry) => {
    commit({ ...state, entries: state.entries.filter(x => x.id !== e.id) });
    toast({ text: `Deleted ${cash(e.cents)}.`, ms: 10000, action: { label: 'Undo', onClick: () => setState(s => { const n = { ...s, entries: [...s.entries, e] }; setSaved(writeBudget(n)); return n; }) } });
  };
  const add = (categoryId: string) => setDlg({ entry: null, categoryId });

  const dialog = <SpendDialog open={!!dlg} entry={dlg?.entry ?? null} categories={state.categories} categoryId={dlg?.categoryId ?? state.categories[0].id} date={defaultDate(month, today)} onClose={() => setDlg(null)} onSave={save} />;
  const disclaimer = <Text variant="body2" color="secondary">Estimates for your own planning. Not financial advice.</Text>;
  const warn = !saved && <Alert severity="warning">This browser would not save your budget. Don’t close this tab, or it will be lost.</Alert>;

  if (open) return <Detail row={open} month={month} onBack={() => setOpenId(null)} onAdd={() => add(open.category.id)} onEdit={e => setDlg({ entry: e, categoryId: e.categoryId })} onDelete={remove} warn={warn} dialog={dialog} disclaimer={disclaimer} today={today} />;

  const over = sum.status === 'over';
  const spentLine = `of ${cash(sum.budgetCents)} budget, ${cash(sum.spentCents)} spent`;
  return (
    <Page narrow>
      {header}
      {warn}
      <Stack direction="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} style={{ width: 48, height: 48 }}><ChevronLeftIcon /></IconButton>
        <Text variant="h2" component="h2" data-testid="budget-month" aria-live="polite">{monthName(m)} {y}</Text>
        <IconButton aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} style={{ width: 48, height: 48 }}><ChevronRightIcon /></IconButton>
      </Stack>
      <Stack spacing={1} style={{ paddingBlock: 8 }}>
        <Text component="p" data-testid="budget-left" aria-live="polite" style={{ fontWeight: 700, color: over ? 'var(--app-red)' : 'inherit' }}>
          {over ? `${cash(-sum.leftCents)} over` : `${cash(sum.leftCents)} left to spend`}
        </Text>
        <Bar ratio={sum.ratio} status={sum.status} label={`Spent ${cash(sum.spentCents)} of ${cash(sum.budgetCents)} this month`} />
        <Text color="secondary" data-testid="budget-spent">{spentLine}</Text>
      </Stack>
      <Button variant="contained" size="large" fullWidth startIcon={<AddIcon />} onClick={() => add(state.categories[0].id)}>Add spending</Button>
      <List aria-label="Categories">
        {sum.rows.map(r => (
          <ListItem key={r.category.id} flush divider>
            <ListButton onClick={() => setOpenId(r.category.id)} style={{ minHeight: 64, paddingBlock: 16 }} aria-label={`${r.category.name}, ${r.leftCents < 0 ? `${cash(-r.leftCents)} over` : `${cash(r.leftCents)} left`}. See spending`}>
              <Stack spacing={1}>
                <Stack direction="row" spacing={2} style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: 600, minWidth: 0 }}>{r.category.name}</Text>
                  <Text style={{ color: r.status === 'over' ? 'var(--app-red)' : 'inherit', flexShrink: 0 }}>{r.leftCents < 0 ? `${cash(-r.leftCents)} over` : `${cash(r.leftCents)} left`}</Text>
                </Stack>
                <Bar ratio={r.ratio} status={r.status} label={`${r.category.name}: spent ${cash(r.spentCents)} of ${cash(r.category.budgetCents)}`} />
                {r.status !== 'ok' && <Text variant="body2" style={{ color: TEXT[r.status] }}>{note(r.status, -r.leftCents)}</Text>}
              </Stack>
            </ListButton>
          </ListItem>
        ))}
      </List>
      <Box><Button onClick={() => setSetup(true)}>Change my budget</Button></Box>
      {disclaimer}
      {dialog}
    </Page>
  );
}

function Detail({ row, month, onBack, onAdd, onEdit, onDelete, warn, dialog, disclaimer, today }: {
  row: CategoryRow; month: string; onBack: () => void; onAdd: () => void; onEdit: (e: BudgetEntry) => void; onDelete: (e: BudgetEntry) => void; warn: React.ReactNode; dialog: React.ReactNode; disclaimer: React.ReactNode; today: string;
}) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const [y, m] = parseMonth(month);
  const best = useMemo(() => (row.category.cat && owned.length ? rankCards(owned, row.category.cat, today, ctx)[0] : undefined), [row.category.cat, owned, today, ctx]);
  const back = best && best.centsPerDollar > 0 ? (row.spentCents > 0 ? { basis: cash(row.spentCents), cents: Math.round(row.spentCents * best.centsPerDollar / 100) } : { basis: '$100', cents: Math.round(best.centsPerDollar * 100) }) : null;
  const over = row.leftCents < 0;
  return (
    <Page narrow>
      <Box><Button startIcon={<ArrowBackIcon />} onClick={onBack}>Back to budget</Button></Box>
      {warn}
      <Stack spacing={1}>
        <Text variant="h1" component="h1">{row.category.name}</Text>
        <Text color="secondary">{monthName(m)} {y}</Text>
        <Text component="p" data-testid="budget-cat-left" style={{ fontWeight: 700, color: over ? 'var(--app-red)' : 'inherit' }}>
          {over ? `${cash(-row.leftCents)} over` : `${cash(row.leftCents)} left`}
        </Text>
        <Bar ratio={row.ratio} status={row.status} label={`${row.category.name}: spent ${cash(row.spentCents)} of ${cash(row.category.budgetCents)}`} />
        <Text color="secondary">of {cash(row.category.budgetCents)}, {cash(row.spentCents)} spent</Text>
        {row.status !== 'ok' && <Text style={{ color: TEXT[row.status] }}>{note(row.status, -row.leftCents)}</Text>}
      </Stack>
      {best && back && (
        <Box data-testid="budget-best-card">
          <Text style={{ fontWeight: 600 }}>Best card for this: {shortName(best.card)} (about {cash(back.cents)} back on {back.basis})</Text>
          <Text variant="body2" color="secondary">An estimate at the card’s usual rate, before any spending limit.</Text>
        </Box>
      )}
      <Button variant="contained" size="large" fullWidth startIcon={<AddIcon />} onClick={onAdd}>Add spending</Button>
      {row.entries.length === 0 ? <Text color="secondary">Nothing spent here this month.</Text> : (
        <List aria-label={`${row.category.name} spending`}>
          {row.entries.map(e => (
            <ListItem key={e.id} flush divider secondaryAction={<IconButton aria-label={`Delete ${cash(e.cents)}${e.note ? ` ${e.note}` : ''}`} onClick={() => onDelete(e)} style={{ width: 48, height: 48 }}><DeleteIcon /></IconButton>}>
              <ListButton onClick={() => onEdit(e)} aria-label={`Edit ${cash(e.cents)}${e.note ? ` ${e.note}` : ''}, ${prettyDate(e.date, false)}`} style={{ minHeight: 64, paddingRight: 64 }}>
                <Stack direction="row" spacing={2} style={{ width: '100%', justifyContent: 'space-between', minWidth: 0 }}>
                  <Stack style={{ minWidth: 0 }}><Text>{e.note || 'Spending'}</Text><Text variant="body2" color="secondary">{prettyDate(e.date, false)}</Text></Stack>
                  <Text style={{ fontWeight: 600 }}>{cash(e.cents)}</Text>
                </Stack>
              </ListButton>
            </ListItem>
          ))}
        </List>
      )}
      {disclaimer}
      {dialog}
    </Page>
  );
}
