import { useCallback, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import CalendarAddIcon from '@mui/icons-material/EventOutlined';
import { Link as RouterLink } from 'react-router-dom';
import { Page, PageHeader, useToast } from '../../components/common';
import rules from '../../data/appRules.json';
import { useData } from '../../lib/data';
import { prettyDate } from '../../lib/dates';
import { MONTHS, chaseStatus, countLast24, countedDate, feeEvents, feeRows, feeText, prettyLong, sortApps } from '../../lib/applications/calc';
import { readApps, writeApps } from '../../lib/applications/store';
import type { AppsState, Application } from '../../lib/applications/types';
import { downloadText } from '../../lib/format';
import { buildIcs } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { AppDialog } from './AppDialog';

const OUT = { approved: 'Approved', declined: 'Declined', pending: 'Pending' } as const;
const TONE = { under: 'success.main', at: 'warning.main', over: 'error.main' } as const;

export default function ApplicationsPage() {
  const today = useToday();
  const toast = useToast();
  const { cards } = useData();
  const { wallet } = useWallet();
  const [state, setState] = useState<AppsState>(() => readApps());
  const [saved, setSaved] = useState(true);
  const [dlg, setDlg] = useState<{ entry: Application | null } | null>(null);
  const commit = useCallback((next: AppsState) => { setState(next); setSaved(writeApps(next)); }, []);
  const rows = useMemo(() => sortApps(state.apps), [state.apps]);
  const n = countLast24(state.apps, today);
  const chase = chaseStatus(state.apps, today);
  const options = useMemo(() => cards.map(c => ({ id: c.id, name: shortName(c) })), [cards]);
  const owned = useMemo(() => wallet.cardIds.map(id => cards.find(c => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c).map(c => ({ id: c.id, name: shortName(c), annualFeeUsd: c.annualFeeUsd })), [cards, wallet.cardIds]);
  const fees = useMemo(() => feeRows(owned, state.feeMonths, state.apps, today), [owned, state.feeMonths, state.apps, today]);

  const save = (a: Application) => {
    const exists = state.apps.some(x => x.id === a.id);
    commit({ ...state, apps: exists ? state.apps.map(x => x.id === a.id ? a : x) : [...state.apps, a] });
    setDlg(null); toast({ text: exists ? 'Saved.' : 'Added.', tone: 'success', ms: 3000 });
  };
  const remove = (a: Application) => {
    commit({ ...state, apps: state.apps.filter(x => x.id !== a.id) }); setDlg(null);
    toast({ text: `Deleted ${a.name}.`, ms: 10000, action: { label: 'Undo', onClick: () => setState(s => { const next = { ...s, apps: [...s.apps, a] }; setSaved(writeApps(next)); return next; }) } });
  };
  const setMonth = (cardId: string, month: number | '') => {
    const feeMonths = { ...state.feeMonths }; if (month === '') delete feeMonths[cardId]; else feeMonths[cardId] = month;
    commit({ ...state, feeMonths });
  };
  const calendar = () => downloadText('perkpilot-yearly-fees.ics', buildIcs(feeEvents(fees), { leadDays: [30], now: new Date(), calName: 'PerkPilot yearly fees' }), 'text/calendar');

  return (
    <Page narrow>
      <PageHeader title="Card applications" what="Write down each card you apply for. We count your new cards and show the rules banks often use. It stays on this device." />
      {!saved && <Alert severity="warning">Your browser would not save this. Your changes will be gone when you close the page.</Alert>}
      <Box data-testid="apps-summary" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
        <Typography component="p" sx={{ fontSize: '3rem', fontWeight: 700, lineHeight: 1.1 }}>{n}</Typography>
        <Typography>new personal {n === 1 ? 'card' : 'cards'} in the last 24 months</Typography>
      </Box>

      <Stack spacing={2} aria-label="Rules" component="section">
        <Typography variant="h2" component="h2">Rules banks often use</Typography>
        {rules.map(r => (
          <Box key={r.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>{r.title}</Typography>
            <Typography sx={{ mt: 0.5 }}>{r.text}</Typography>
            {r.counts && (
              <Box data-testid="chase-status" sx={{ mt: 1 }}>
                <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: TONE[chase.band] }}>You are at {chase.count} of 5</Typography>
                <Typography>{chase.text}</Typography>
                {chase.dropText && <Typography>{chase.dropText}</Typography>}
              </Box>
            )}
          </Box>
        ))}
        <Typography variant="body2" color="text.secondary">Rules change. Check with the issuer before you apply. Last checked {prettyLong(rules[0].verified)}. These come from issuer terms and common reports, so confirm them with the issuer.</Typography>
      </Stack>

      <Stack spacing={2} component="section" aria-label="Your applications">
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h2" component="h2">Your applications</Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlg({ entry: null })} sx={{ minHeight: 48 }}>Add application</Button>
        </Stack>
        {rows.length === 0 ? <Typography color="text.secondary">Nothing yet. Add a card you applied for, even if it was declined.</Typography> : (
          <List disablePadding aria-label="Applications, newest first" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
            {rows.map((a, i) => (
              <ListItem key={a.id} disablePadding divider={i < rows.length - 1}>
                <ListItemButton onClick={() => setDlg({ entry: a })} data-testid="app-row" sx={{ minHeight: 64, py: 1.5, display: 'block' }}>
                  <Typography sx={{ fontWeight: 600 }}>{a.name}</Typography>
                  <Typography>{OUT[a.outcome]}{!a.personal ? ', business card' : ''}. Applied {prettyDate(a.applied)}.{a.outcome === 'approved' && a.opened && a.opened !== a.applied ? ` Opened ${prettyDate(countedDate(a))}.` : ''}</Typography>
                  {a.note && <Typography variant="body2" color="text.secondary">{a.note}</Typography>}
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </Stack>

      <Stack spacing={2} component="section" aria-label="Yearly fees">
        <Typography variant="h2" component="h2">Yearly fees</Typography>
        {fees.length === 0 ? <Typography color="text.secondary">None of your cards have a yearly fee, or you have not added cards yet.</Typography> : (
          <>
            <List disablePadding aria-label="Yearly fees by card" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
              {fees.map((r, i) => (
                <ListItem key={r.cardId} divider={i < fees.length - 1} data-testid="fee-row" sx={{ display: 'block', py: 1.5 }}>
                  <Typography sx={{ fontWeight: 600 }}>{r.name}</Typography>
                  <Typography sx={{ mb: 1 }}>{feeText(r)}</Typography>
                  <TextField select size="small" fullWidth slotProps={{ select: { native: true } }} label={`Month the ${r.name} fee posts`} value={r.choice ?? ''} onChange={e => setMonth(r.cardId, e.target.value === '' ? '' : Number(e.target.value))}>
                    <option value="">Not set</option>
                    <option value={0}>Same month I opened it</option>
                    {MONTHS.map((m, k) => <option key={m} value={k + 1}>{m}</option>)}
                  </TextField>
                </ListItem>
              ))}
            </List>
            <Link component={RouterLink} to="/worth-it" sx={{ alignSelf: 'flex-start' }}>Is my card worth it?</Link>
            {fees.some(r => r.month) && <Box><Button variant="outlined" startIcon={<CalendarAddIcon />} onClick={calendar} sx={{ minHeight: 48 }}>Add fee reminders to my calendar</Button></Box>}
          </>
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary">Estimates for your own planning. Not financial advice.</Typography>
      <AppDialog open={!!dlg} entry={dlg?.entry ?? null} cards={options} today={today} onClose={() => setDlg(null)} onSave={save} onDelete={() => dlg?.entry && remove(dlg.entry)} />
    </Page>
  );
}
