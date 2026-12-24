import { useCallback, useMemo, useState } from 'react';
import { Alert, Box, Button, List, ListButton, ListItem, Stack, Text, TextField, SelectOption } from '../../ui';
import { AddIcon, CalendarAddIcon } from '../../ui/icons';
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
      <Box data-testid="apps-summary" style={{ padding: 16 }}>
        <Text component="p" style={{ fontWeight: 700 }}>{n}</Text>
        <Text>new personal {n === 1 ? 'card' : 'cards'} in the last 24 months</Text>
      </Box>

      <Stack spacing={2} aria-label="Rules" component="section">
        <Text variant="h2" component="h2">Rules banks often use</Text>
        {rules.map(r => (
          <Box key={r.id} style={{ padding: 16 }}>
            <Text style={{ fontWeight: 600 }}>{r.title}</Text>
            <Text style={{ marginTop: 4 }}>{r.text}</Text>
            {r.counts && (
              <Box data-testid="chase-status" style={{ marginTop: 8 }}>
                <Text style={{ fontWeight: 700, color: TONE[chase.band] }}>You are at {chase.count} of 5</Text>
                <Text>{chase.text}</Text>
                {chase.dropText && <Text>{chase.dropText}</Text>}
              </Box>
            )}
          </Box>
        ))}
        <Text variant="body2" color="secondary">Rules change. Check with the issuer before you apply. Last checked {prettyLong(rules[0].verified)}. These come from issuer terms and common reports, so confirm them with the issuer.</Text>
      </Stack>

      <Stack spacing={2} component="section" aria-label="Your applications">
        <Stack direction="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="h2" component="h2">Your applications</Text>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlg({ entry: null })}>Add application</Button>
        </Stack>
        {rows.length === 0 ? <Text color="secondary">Nothing yet. Add a card you applied for, even if it was declined.</Text> : (
          <List aria-label="Applications, newest first" style={{ overflow: 'hidden' }}>
            {rows.map((a, i) => (
              <ListItem key={a.id} flush divider={i < rows.length - 1}>
                <ListButton onClick={() => setDlg({ entry: a })} data-testid="app-row" style={{ minHeight: 64, paddingBlock: 12 }}>
                  <Text style={{ fontWeight: 600 }}>{a.name}</Text>
                  <Text>{OUT[a.outcome]}{!a.personal ? ', business card' : ''}. Applied {prettyDate(a.applied)}.{a.outcome === 'approved' && a.opened && a.opened !== a.applied ? ` Opened ${prettyDate(countedDate(a))}.` : ''}</Text>
                  {a.note && <Text variant="body2" color="secondary">{a.note}</Text>}
                </ListButton>
              </ListItem>
            ))}
          </List>
        )}
      </Stack>

      <Stack spacing={2} component="section" aria-label="Yearly fees">
        <Text variant="h2" component="h2">Yearly fees</Text>
        {fees.length === 0 ? <Text color="secondary">None of your cards have a yearly fee, or you have not added cards yet.</Text> : (
          <>
            <List aria-label="Yearly fees by card" style={{ overflow: 'hidden' }}>
              {fees.map((r, i) => (
                <ListItem key={r.cardId} divider={i < fees.length - 1} data-testid="fee-row" style={{ paddingBlock: 12 }}>
                  <Text style={{ fontWeight: 600 }}>{r.name}</Text>
                  <Text style={{ marginBottom: 8 }}>{feeText(r)}</Text>
                  <TextField select fullWidth label={`Month the ${r.name} fee posts`} value={r.choice ?? ''} onChange={e => setMonth(r.cardId, e.target.value === '' ? '' : Number(e.target.value))}>
                    <SelectOption value="">Not set</SelectOption>
                    <SelectOption value={0}>Same month I opened it</SelectOption>
                    {MONTHS.map((m, k) => <SelectOption key={m} value={k + 1}>{m}</SelectOption>)}
                  </TextField>
                </ListItem>
              ))}
            </List>
            <RouterLink to="/worth-it" style={{ alignSelf: 'flex-start' }}>Is my card worth it?</RouterLink>
            {fees.some(r => r.month) && <Box><Button variant="outlined" startIcon={<CalendarAddIcon />} onClick={calendar}>Add fee reminders to my calendar</Button></Box>}
          </>
        )}
      </Stack>
      <Text variant="body2" color="secondary">Estimates for your own planning. Not financial advice.</Text>
      <AppDialog open={!!dlg} entry={dlg?.entry ?? null} cards={options} today={today} onClose={() => setDlg(null)} onSave={save} onDelete={() => dlg?.entry && remove(dlg.entry)} />
    </Page>
  );
}
