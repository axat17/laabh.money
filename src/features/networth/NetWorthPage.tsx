import { useCallback, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { EmptyState, Page, PageHeader, useToast } from '../../components/common';
import { debtsToCents, history, saveSnapshot, totals } from '../../lib/networth/calc';
import { readNetWorth, writeNetWorth } from '../../lib/networth/store';
import { MAX_LINES, type Line, type NetWorthState } from '../../lib/networth/types';
import { monthName } from '../../lib/dates';
import { usd } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { LineDialog } from './LineDialog';

const cash = (cents: number) => usd(Math.trunc(cents) / 100, cents % 100 ? 2 : 0);
const monthLabel = (k: string) => `${monthName(Number(k.slice(5)))} ${k.slice(0, 4)}`;

export default function NetWorthPage() {
  const today = useToday();
  const toast = useToast();
  const { wallet } = useWallet();
  const debtCents = useMemo(() => debtsToCents(wallet.debts ?? []), [wallet.debts]);
  const [state, setState] = useState<NetWorthState>(() => readNetWorth());
  const [saved, setSaved] = useState(true);
  const [dlg, setDlg] = useState<{ kind: 'own' | 'owe'; line: Line | null } | null>(null);
  const commit = useCallback((next: NetWorthState) => { setState(next); setSaved(writeNetWorth(next)); }, []);
  const t = totals(state.own, state.owe, debtCents);
  const rows = useMemo(() => history(state.snapshots), [state.snapshots]);
  const month = today.slice(0, 7);

  const save = (l: Line) => {
    const k = dlg!.kind; const list = state[k]; const exists = list.some(x => x.id === l.id);
    commit({ ...state, [k]: exists ? list.map(x => (x.id === l.id ? l : x)) : [...list, l] });
    setDlg(null); toast({ text: exists ? 'Saved.' : 'Added.', tone: 'success', ms: 3000 });
  };
  const remove = (l: Line) => {
    const k = dlg!.kind;
    commit({ ...state, [k]: state[k].filter(x => x.id !== l.id) }); setDlg(null);
    toast({ text: `Deleted ${l.name}.`, ms: 10000, action: { label: 'Undo', onClick: () => setState(s => { const n = { ...s, [k]: [...s[k], l] }; setSaved(writeNetWorth(n)); return n; }) } });
  };
  const snapshot = () => {
    const had = state.snapshots.some(s => s.month === month);
    commit({ ...state, snapshots: saveSnapshot(state.snapshots, { month, ownCents: t.ownCents, oweCents: t.oweCents }) });
    toast({ text: had ? 'Snapshot updated for this month.' : 'Snapshot saved.', tone: 'success', ms: 3000 });
  };
  const header = <PageHeader title="Net worth" what="What you own minus what you owe. You type it in. It stays on this device." />;
  const dialog = <LineDialog open={!!dlg} kind={dlg?.kind ?? 'own'} line={dlg?.line ?? null} onClose={() => setDlg(null)} onSave={save} onDelete={remove} />;
  const disclaimer = <Typography variant="body2" color="text.secondary">Estimates for your own planning. Not financial advice.</Typography>;

  if (state.own.length === 0 && state.owe.length === 0 && debtCents === 0 && rows.length === 0) return (
    <Page narrow>{header}
      <EmptyState title="Nothing added yet" action={<Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => setDlg({ kind: 'own', line: null })} sx={{ minHeight: 48 }}>Add what you own</Button>}>
        Add what you own, like cash and savings, and what you owe. We’ll show the difference.
      </EmptyState>
      {disclaimer}{dialog}
    </Page>
  );

  const section = (kind: 'own' | 'owe', title: string, addLabel: string) => (
    <Stack spacing={1}>
      <Typography variant="h2" component="h2">{title}</Typography>
      <List aria-label={title} disablePadding>
        {kind === 'owe' && debtCents > 0 && (
          <ListItem divider sx={{ minHeight: 56 }} data-testid="networth-debts">
            <Typography>Debts you added in My debts: {cash(debtCents)}</Typography>
          </ListItem>
        )}
        {state[kind].map(l => (
          <ListItem key={l.id} disablePadding divider>
            <ListItemButton onClick={() => setDlg({ kind, line: l })} sx={{ minHeight: 56 }} aria-label={`Edit ${l.name}, ${cash(l.cents)}`}>
              <Stack direction="row" spacing={2} sx={{ width: '100%', justifyContent: 'space-between', minWidth: 0 }}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{l.name}</Typography>
                <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{cash(l.cents)}</Typography>
              </Stack>
            </ListItemButton>
          </ListItem>
        ))}
      </List>
      <div><Button startIcon={<AddIcon />} onClick={() => setDlg({ kind, line: null })} disabled={state[kind].length >= MAX_LINES} sx={{ minHeight: 48 }}>{addLabel}</Button></div>
    </Stack>
  );

  return (
    <Page narrow>
      {header}
      {!saved && <Alert severity="warning">This browser would not save your numbers. Don’t close this tab, or they will be lost.</Alert>}
      <Stack spacing={0.5} sx={{ py: 1 }}>
        <Typography component="p" data-testid="networth-total" aria-live="polite" sx={{ fontSize: { xs: '2.5rem', md: '4rem' }, lineHeight: 1.1, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: t.netCents < 0 ? 'error.main' : 'text.primary' }}>
          {cash(t.netCents)}
        </Typography>
        <Typography color="text.secondary" data-testid="networth-split">You own {cash(t.ownCents)} and owe {cash(t.oweCents)}</Typography>
      </Stack>
      {section('own', 'What I own', 'Add what you own')}
      {section('owe', 'What I owe', 'Add what you owe')}
      <Button variant="contained" size="large" fullWidth onClick={snapshot} sx={{ minHeight: 56 }}>Save this month’s snapshot</Button>
      {rows.length > 0 && (
        <Stack spacing={1}>
          <Typography variant="h2" component="h2">Month by month</Typography>
          <List aria-label="Snapshots" disablePadding>
            {rows.map(r => (
              <ListItem key={r.month} divider data-testid="networth-history-row" sx={{ minHeight: 56 }}>
                <Stack direction="row" spacing={2} sx={{ width: '100%', justifyContent: 'space-between' }}>
                  <Typography>{monthLabel(r.month)}</Typography>
                  <Stack sx={{ textAlign: 'right' }}>
                    <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: r.netCents < 0 ? 'error.main' : 'text.primary' }}>{cash(r.netCents)}</Typography>
                    {r.changeCents != null && <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{r.changeCents >= 0 ? '+' : '-'}{cash(Math.abs(r.changeCents))}</Typography>}
                  </Stack>
                </Stack>
              </ListItem>
            ))}
          </List>
        </Stack>
      )}
      {disclaimer}
      {dialog}
    </Page>
  );
}
