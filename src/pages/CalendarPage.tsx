import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, Grid, IconButton, List, ListItem, ListText, Segment, SegmentButton, Stack, Text } from '../ui';
import { CalendarAddIcon, ChevronLeftIcon, ChevronRightIcon } from '../ui/icons';
import { Page, PageHeader, Section } from '../components/common';
import { NoCardsYet } from '../components/walletUi';
import { eventsInRange, type CalEvent } from '../lib/calendar';
import { useData } from '../lib/data';
import { addDays, addMonths, fmt, monthName, parseYMD } from '../lib/dates';
import { downloadText } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { debtEvents } from '../lib/debt/reminders';
import { money100, moneyTitle, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';

const LEADS = [[30, '1 month before'], [14, '2 weeks before'], [7, '1 week before'], [3, '3 days before'], [1, '1 day before'], [0, 'On the last day']] as const;

function MonthBlock({ year, month, events, isNow }: { year: number; month: number; events: CalEvent[]; isNow: boolean }) {
  const open = events.filter(e => !e.used).reduce((s, e) => s + e.benefit.valueUsd, 0);
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  return (
    <Section title={`${monthName(month)} ${year}`} action={open > 0 ? <Chip size="small" variant="outlined" color={isNow ? 'warning' : 'default'} label={<><span data-testid={`month-open-${ym}`}>{money100(open)}</span> to use</>} style={{ marginRight: 8 }} /> : undefined}>
      {events.length === 0 ? <Text color="secondary">Nothing runs out this month.</Text> : (
        <List>
          {events.map((e, i) => (
            <ListItem key={i} divider>
              <Box style={{ width: 44, textAlign: 'center', flexShrink: 0, marginRight: 12 }}><Text style={{ fontWeight: 700 }}>{Number(e.date.slice(8))}</Text><Text variant="caption" color="secondary">{monthName(month).slice(0, 3)}</Text></Box>
              <ListText primary={<span style={e.used ? { textDecoration: 'line-through' } : undefined}>{moneyTitle(e.benefit)}</span>} secondary={shortName(e.card)} bold />
              {e.used && <Chip size="small" color="success" variant="outlined" label="Used" />}
            </ListItem>
          ))}
        </List>
      )}
    </Section>
  );
}

export default function CalendarPage() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const [view, setView] = useState<'quarter' | 'year'>('quarter');
  const [offset, setOffset] = useState(0);
  const [y0, m0] = parseYMD(today);
  const start = view === 'quarter' ? addMonths(fmt(y0, m0, 1), offset * 3) : addMonths(fmt(y0, 1, 1), offset * 12);
  const span = view === 'quarter' ? 3 : 12;
  const end = addMonths(start, span);
  const events = useMemo(() => eventsInRange(cards, wallet, start, addDays(end, -1)).filter(e => e.benefit.valueUsd > 0), [cards, wallet, start, end]);
  const months = Array.from({ length: span }, (_, k) => parseYMD(addMonths(start, k)));
  const needDate = wallet.cardIds.some(id => cards.find(c => c.id === id)?.benefits.some(b => b.resetBasis === 'anniversary' && !wallet.openDates[id]));
  const leads = wallet.settings.leadDays;
  const toggleLead = (n: number) => actions.setSettings({ leadDays: leads.includes(n) ? leads.filter(x => x !== n) : [...leads, n] });
  const download = () => downloadText('perkpilot-reminders.ics', buildIcs([...benefitEvents(cards, wallet, today), ...debtEvents(wallet.debts ?? [], new Date())], { leadDays: leads, now: new Date(), calName: 'PerkPilot free money reminders' }), 'text/calendar');
  const header = <PageHeader title="Reminders calendar" what="See when your free money runs out, month by month. Then add reminders to your own calendar." />;
  if (!wallet.cardIds.length) return <Page>{header}<NoCardsYet /></Page>;
  const [sy, sm] = parseYMD(start);
  const [ey, em] = parseYMD(addMonths(start, span - 1));
  const title = view === 'quarter' ? `${monthName(sm)} ${sy} – ${monthName(em)} ${ey}` : String(sy);
  return (
    <Page>
      {header}
      <Card><CardContent>
        <Text variant="h2" component="h2">Add reminders to my calendar</Text>
        <Text color="secondary" style={{ marginBottom: 16 }}>Works with iPhone, Google and Outlook calendars. Your phone will remind you before free money runs out.</Text>
        <Stack direction="row" spacing={2} style={{ flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Box component="fieldset" style={{ padding: 0, margin: 0, border: 0 }}>
            <legend>Remind me:</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>{LEADS.map(([n, l]) => <Checkbox key={n} checked={leads.includes(n)} onChange={() => toggleLead(n)}>{l}</Checkbox>)}</div>
          </Box>
          <Button variant="contained" startIcon={<CalendarAddIcon />} onClick={download}>Add reminders to my calendar</Button>
        </Stack>
      </CardContent></Card>
      <Stack direction="row" spacing={1.5} style={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <Segment aria-label="How much to show" value={view} onChange={(_, v: 'quarter' | 'year' | null) => { if (v) { setView(v); setOffset(0); } }}>
          <SegmentButton value="quarter">Next 3 months</SegmentButton>
          <SegmentButton value="year">Whole year</SegmentButton>
        </Segment>
        <Stack direction="row" spacing={1} style={{ alignItems: 'center' }}>
          <IconButton aria-label="Earlier" onClick={() => setOffset(o => o - 1)}><ChevronLeftIcon /></IconButton>
          <Text style={{ fontWeight: 600 }} aria-live="polite">{title}</Text>
          <IconButton aria-label="Later" onClick={() => setOffset(o => o + 1)}><ChevronRightIcon /></IconButton>
          {offset !== 0 && <Button onClick={() => setOffset(0)}>Back to today</Button>}
        </Stack>
      </Stack>
      {needDate && <Alert severity="info">Some free money comes once per card year. Tell us the month you got the card on the <RouterLink to="/free-money">Free money</RouterLink> page to see it here.</Alert>}
      <Grid container spacing={2}>{months.map(([y, m]) => <Grid key={`${y}-${m}`} size={{ xs: 12, md: 6, xl: 4 }}><MonthBlock year={y} month={m} isNow={y === y0 && m === m0}
        events={events.filter(e => e.date.startsWith(`${y}-${String(m).padStart(2, '0')}`))} /></Grid>)}</Grid>
      <Text variant="body2" color="secondary">Dates show the last day you can use the money.</Text>
    </Page>
  );
}
