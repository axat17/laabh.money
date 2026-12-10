import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import CalendarAddIcon from '@mui/icons-material/EventAvailable';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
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
    <Section title={`${monthName(month)} ${year}`} action={open > 0 ? <Chip size="small" variant="outlined" color={isNow ? 'warning' : 'default'} label={<><span data-testid={`month-open-${ym}`}>{money100(open)}</span> to use</>} sx={{ mr: 1 }} /> : undefined}>
      {events.length === 0 ? <Typography color="text.secondary">Nothing runs out this month.</Typography> : (
        <List disablePadding>
          {events.map((e, i) => (
            <ListItem key={i} disableGutters divider>
              <Box sx={{ width: 44, textAlign: 'center', flexShrink: 0, mr: 1.5 }}><Typography sx={{ fontWeight: 700, lineHeight: 1.2 }}>{Number(e.date.slice(8))}</Typography><Typography variant="caption" color="text.secondary">{monthName(month).slice(0, 3)}</Typography></Box>
              <ListItemText primary={<span style={e.used ? { textDecoration: 'line-through' } : undefined}>{moneyTitle(e.benefit)}</span>} secondary={shortName(e.card)} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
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
        <Typography variant="h2" component="h2">Add reminders to my calendar</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>Works with iPhone, Google and Outlook calendars. Your phone will remind you before free money runs out.</Typography>
        <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
            <FormLabel component="legend">Remind me:</FormLabel>
            <FormGroup row>{LEADS.map(([n, l]) => <FormControlLabel key={n} control={<Checkbox checked={leads.includes(n)} onChange={() => toggleLead(n)} />} label={l} />)}</FormGroup>
          </Box>
          <Button variant="contained" startIcon={<CalendarAddIcon />} onClick={download}>Add reminders to my calendar</Button>
        </Stack>
      </CardContent></Card>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <ToggleButtonGroup exclusive aria-label="How much to show" value={view} onChange={(_, v: 'quarter' | 'year' | null) => { if (v) { setView(v); setOffset(0); } }}>
          <ToggleButton value="quarter">Next 3 months</ToggleButton>
          <ToggleButton value="year">Whole year</ToggleButton>
        </ToggleButtonGroup>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <IconButton aria-label="Earlier" onClick={() => setOffset(o => o - 1)}><ChevronLeftIcon /></IconButton>
          <Typography sx={{ fontWeight: 600 }} aria-live="polite">{title}</Typography>
          <IconButton aria-label="Later" onClick={() => setOffset(o => o + 1)}><ChevronRightIcon /></IconButton>
          {offset !== 0 && <Button onClick={() => setOffset(0)}>Back to today</Button>}
        </Stack>
      </Stack>
      {needDate && <Alert severity="info">Some free money comes once per card year. Tell us the month you got the card on the <Link component={RouterLink} to="/free-money">Free money</Link> page to see it here.</Alert>}
      <Grid container spacing={2}>{months.map(([y, m]) => <Grid key={`${y}-${m}`} size={{ xs: 12, md: 6, xl: 4 }}><MonthBlock year={y} month={m} isNow={y === y0 && m === m0}
        events={events.filter(e => e.date.startsWith(`${y}-${String(m).padStart(2, '0')}`))} /></Grid>)}</Grid>
      <Typography variant="body2" color="text.secondary">Dates show the last day you can use the money.</Typography>
    </Page>
  );
}
