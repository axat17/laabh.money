import { useCallback, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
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
  return <LinearProgress variant="determinate" value={Math.min(100, ratio * 100)} color={COLOR[status]} aria-label={label} sx={{ height: 8, borderRadius: 1 }} />;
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
      <EmptyState title="No budget yet" action={<Button variant="contained" size="large" onClick={() => setSetup(true)} sx={{ minHeight: 48 }}>Set up budget</Button>}>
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
  const disclaimer = <Typography variant="body2" color="text.secondary">Estimates for your own planning. Not financial advice.</Typography>;
  const warn = !saved && <Alert severity="warning">This browser would not save your budget. Don’t close this tab, or it will be lost.</Alert>;

  if (open) return <Detail row={open} month={month} onBack={() => setOpenId(null)} onAdd={() => add(open.category.id)} onEdit={e => setDlg({ entry: e, categoryId: e.categoryId })} onDelete={remove} warn={warn} dialog={dialog} disclaimer={disclaimer} today={today} />;

  const over = sum.status === 'over';
  const spentLine = `of ${cash(sum.budgetCents)} budget, ${cash(sum.spentCents)} spent`;
  return (
    <Page narrow>
      {header}
      {warn}
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} sx={{ width: 48, height: 48 }}><ChevronLeftIcon /></IconButton>
        <Typography variant="h2" component="h2" data-testid="budget-month" aria-live="polite">{monthName(m)} {y}</Typography>
        <IconButton aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} sx={{ width: 48, height: 48 }}><ChevronRightIcon /></IconButton>
      </Stack>
      <Stack spacing={1} sx={{ py: 1 }}>
        <Typography component="p" data-testid="budget-left" aria-live="polite" sx={{ fontSize: { xs: '2.5rem', md: '4rem' }, lineHeight: 1.1, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: over ? 'error.main' : 'text.primary' }}>
          {over ? `${cash(-sum.leftCents)} over` : `${cash(sum.leftCents)} left to spend`}
        </Typography>
        <Bar ratio={sum.ratio} status={sum.status} label={`Spent ${cash(sum.spentCents)} of ${cash(sum.budgetCents)} this month`} />
        <Typography color="text.secondary" data-testid="budget-spent" sx={{ fontVariantNumeric: 'tabular-nums' }}>{spentLine}</Typography>
      </Stack>
      <Button variant="contained" size="large" fullWidth startIcon={<AddIcon />} onClick={() => add(state.categories[0].id)} sx={{ minHeight: 56 }}>Add spending</Button>
      <List aria-label="Categories" disablePadding>
        {sum.rows.map(r => (
          <ListItem key={r.category.id} disablePadding divider>
            <ListItemButton onClick={() => setOpenId(r.category.id)} sx={{ minHeight: 64, py: 2, display: 'block' }} aria-label={`${r.category.name}, ${r.leftCents < 0 ? `${cash(-r.leftCents)} over` : `${cash(r.leftCents)} left`}. See spending`}>
              <Stack spacing={1}>
                <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
                  <Typography sx={{ fontWeight: 600, minWidth: 0 }}>{r.category.name}</Typography>
                  <Typography sx={{ fontVariantNumeric: 'tabular-nums', color: r.status === 'over' ? 'error.main' : 'text.primary', flexShrink: 0 }}>{r.leftCents < 0 ? `${cash(-r.leftCents)} over` : `${cash(r.leftCents)} left`}</Typography>
                </Stack>
                <Bar ratio={r.ratio} status={r.status} label={`${r.category.name}: spent ${cash(r.spentCents)} of ${cash(r.category.budgetCents)}`} />
                {r.status !== 'ok' && <Typography variant="body2" sx={{ color: TEXT[r.status] }}>{note(r.status, -r.leftCents)}</Typography>}
              </Stack>
            </ListItemButton>
          </ListItem>
        ))}
      </List>
      <Box><Button onClick={() => setSetup(true)} sx={{ minHeight: 48 }}>Change my budget</Button></Box>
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
      <Box><Button startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ minHeight: 48 }}>Back to budget</Button></Box>
      {warn}
      <Stack spacing={1}>
        <Typography variant="h1" component="h1">{row.category.name}</Typography>
        <Typography color="text.secondary">{monthName(m)} {y}</Typography>
        <Typography component="p" data-testid="budget-cat-left" sx={{ fontSize: { xs: '2.5rem', md: '4rem' }, lineHeight: 1.1, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: over ? 'error.main' : 'text.primary' }}>
          {over ? `${cash(-row.leftCents)} over` : `${cash(row.leftCents)} left`}
        </Typography>
        <Bar ratio={row.ratio} status={row.status} label={`${row.category.name}: spent ${cash(row.spentCents)} of ${cash(row.category.budgetCents)}`} />
        <Typography color="text.secondary">of {cash(row.category.budgetCents)}, {cash(row.spentCents)} spent</Typography>
        {row.status !== 'ok' && <Typography sx={{ color: TEXT[row.status] }}>{note(row.status, -row.leftCents)}</Typography>}
      </Stack>
      {best && back && (
        <Box data-testid="budget-best-card">
          <Typography sx={{ fontWeight: 600 }}>Best card for this: {shortName(best.card)} (about {cash(back.cents)} back on {back.basis})</Typography>
          <Typography variant="body2" color="text.secondary">An estimate at the card’s usual rate, before any spending limit.</Typography>
        </Box>
      )}
      <Button variant="contained" size="large" fullWidth startIcon={<AddIcon />} onClick={onAdd} sx={{ minHeight: 56 }}>Add spending</Button>
      {row.entries.length === 0 ? <Typography color="text.secondary">Nothing spent here this month.</Typography> : (
        <List aria-label={`${row.category.name} spending`} disablePadding>
          {row.entries.map(e => (
            <ListItem key={e.id} disablePadding divider secondaryAction={<IconButton edge="end" aria-label={`Delete ${cash(e.cents)}${e.note ? ` ${e.note}` : ''}`} onClick={() => onDelete(e)} sx={{ width: 48, height: 48 }}><DeleteIcon /></IconButton>}>
              <ListItemButton onClick={() => onEdit(e)} aria-label={`Edit ${cash(e.cents)}${e.note ? ` ${e.note}` : ''}, ${prettyDate(e.date, false)}`} sx={{ minHeight: 64, pr: 8 }}>
                <Stack direction="row" spacing={2} sx={{ width: '100%', justifyContent: 'space-between', minWidth: 0 }}>
                  <Stack sx={{ minWidth: 0 }}><Typography sx={{ overflowWrap: 'anywhere' }}>{e.note || 'Spending'}</Typography><Typography variant="body2" color="text.secondary">{prettyDate(e.date, false)}</Typography></Stack>
                  <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{cash(e.cents)}</Typography>
                </Stack>
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      )}
      {disclaimer}
      {dialog}
    </Page>
  );
}
