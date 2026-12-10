import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import CalendarIcon from '@mui/icons-material/EventAvailable';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import { EmptyState, LinkButton, Page, PageHeader, Section, useToast } from '../../components/common';
import { debtEvents } from '../../lib/debt/reminders';
import { buildIcs } from '../../lib/ics';
import { downloadText } from '../../lib/format';
import { money, pct } from '../../lib/debt/money';
import { totals } from '../../lib/debt/summary';
import { DEBT_TYPE_LABEL, MAX_DEBTS, type Debt } from '../../lib/debt/types';
import { overallUtilization, utilization } from '../../lib/debt/utilization';
import { useNotifications } from '../../lib/native/useNotifications';
import { useWallet } from '../../lib/useWallet';
import { DebtSheet } from './DebtSheet';
import { Big, Gauge, WhatsThis } from './shared';

export default function MyDebtsPage() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const { supported, enable } = useNotifications();
  const debts = wallet.debts ?? [];
  const [editing, setEditing] = useState<Debt | null>(null);
  const [open, setOpen] = useState(false);
  const t = useMemo(() => totals(debts), [debts]);
  const overall = useMemo(() => overallUtilization(debts), [debts]);
  const add = () => { setEditing(null); setOpen(true); };
  const save = (d: Debt) => { actions.upsertDebt(d); setOpen(false); toast({ text: editing ? 'Saved.' : `Added ${d.name}.`, tone: 'success' }); };
  const remove = (d: Debt) => { actions.removeDebt(d.id); toast({ text: `Removed ${d.name}.`, ms: 10000, action: { label: 'Undo', onClick: () => actions.upsertDebt(d) } }); };
  const reminders = debts.some(d => d.remind && d.dueDay);
  const calendar = () => downloadText('perkpilot-debt-reminders.ics', buildIcs(debtEvents(debts, new Date()), { leadDays: [2], now: new Date(), calName: 'PerkPilot payment reminders' }), 'text/calendar');

  return (
    <Page narrow>
      <PageHeader title="My debts" what="Type in what you owe. It stays on this device. We never connect to a bank." />
      {debts.length === 0 ? (
        <EmptyState title="Nothing here yet" action={<Button variant="contained" size="large" startIcon={<AddIcon />} onClick={add}>Add what you owe</Button>}>
          Add a card or loan to see the best way to pay it off.
        </EmptyState>
      ) : (
        <>
          <Section aria-label="Totals">
            <Stack spacing={2}>
              <Big size="hero" label="You owe" value={money(t.owed)} />
              <Typography color="text.secondary" aria-live="polite" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                Smallest payments {money(t.minimums)}/month · average rate {pct(t.avgRatePct)} <WhatsThis slug="apr-vs-interest-rate" />
              </Typography>
              {overall && (
                <Stack spacing={1}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}><Typography sx={{ fontWeight: 600 }}>Cards are {Math.round(overall.pct)}% full</Typography><Typography color="text.secondary">{overall.label}</Typography></Stack>
                  <Gauge pct={overall.pct} band={overall.band} label="All cards together, share of the limit used" />
                  <Typography color="text.secondary">{overall.note} <WhatsThis slug="credit-utilization" /></Typography>
                </Stack>
              )}
              <LinkButton to="/payoff" size="large" fullWidth>See my payoff plan</LinkButton>
            </Stack>
          </Section>
          <Section>
            <List aria-label="My debts" disablePadding>
              {debts.map(d => {
                const u = d.type === 'card' && d.limit ? utilization(d.balance, d.limit) : null;
                return (
                  <ListItem key={d.id} divider disableGutters sx={{ py: 3, display: 'block' }}>
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 600 }}>{d.name} <Chip size="small" variant="outlined" label={DEBT_TYPE_LABEL[d.type]} sx={{ ml: 1 }} /></Typography>
                          <Typography color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{pct(d.aprPct, 2)} a year · smallest payment {money(d.minPayment)}/month{d.dueDay ? ` · due the ${d.dueDay}${ord(d.dueDay)}` : ''}</Typography>
                        </Stack>
                        <Typography variant="h3" component="p" aria-label={`Owed ${money(d.balance)}`} sx={{ whiteSpace: 'nowrap', flex: 'none', fontVariantNumeric: 'tabular-nums' }}>{money(d.balance)}</Typography>
                      </Stack>
                      {u && <Stack spacing={0.5}><Gauge pct={u.pct} band={u.band} label={`${d.name}, share of the limit used`} /><Typography color="text.secondary">{Math.round(u.pct)}% of your {money(d.limit!)} limit · {u.label}</Typography></Stack>}
                      <Stack direction="row" spacing={1}>
                        <Button variant="outlined" startIcon={<EditIcon />} onClick={() => { setEditing(d); setOpen(true); }} aria-label={`Edit ${d.name}`}>Edit</Button>
                        <Button variant="outlined" color="error" startIcon={<DeleteIcon />} onClick={() => remove(d)} aria-label={`Remove ${d.name}`}>Remove</Button>
                      </Stack>
                    </Stack>
                  </ListItem>
                );
              })}
            </List>
          </Section>
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Button variant="outlined" size="large" startIcon={<AddIcon />} onClick={add} disabled={debts.length >= MAX_DEBTS}>Add what you owe</Button>
            {reminders && !supported && <Button startIcon={<CalendarIcon />} onClick={calendar}>Add payment reminders to my calendar</Button>}
          </Stack>
        </>
      )}
      <Divider />
      <Box><Typography variant="body2" color="text.secondary">These numbers are typed in by you and stay on this device. They are not shared or saved on our servers. <Link component={RouterLink} to="/learn">Learn how interest works</Link></Typography></Box>
      <DebtSheet open={open} debt={editing} onClose={() => setOpen(false)} onSave={save} onRemindOn={supported ? () => { void enable(); } : undefined} />
    </Page>
  );
}
const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
