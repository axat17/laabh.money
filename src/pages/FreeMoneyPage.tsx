import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MuiCard from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Collapse from '@mui/material/Collapse';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CalendarAddIcon from '@mui/icons-material/EventAvailable';
import CheckIcon from '@mui/icons-material/Check';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import NotificationsIcon from '@mui/icons-material/NotificationsActiveOutlined';
import { LinkButton, EmptyState, Page, PageHeader, Section, useToast } from '../components/common';
import { benefitIcon } from '../components/icons';
import { NoCardsYet } from '../components/walletUi';
import { buildInstances, moneyLeft, type BenefitInstance } from '../lib/benefits';
import { useData } from '../lib/data';
import { monthName, prettyDate } from '../lib/dates';
import { downloadText, usd } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { debtEvents } from '../lib/debt/reminders';
import { useNotifications } from '../lib/native/useNotifications';
import { deadlineGroups, endsThisMonth, howOften, issuerShort, money100, moneyTitle, plainify, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { useTick } from '../features/habits/useTick';
import { UsageBar } from '../features/v5/shared';

function MonthPicker({ card }: { card: Card }) {
  const { actions } = useWallet();
  const today = useToday();
  const ty = Number(today.slice(0, 4));
  const [m, setM] = useState('');
  const [y, setY] = useState('');
  const save = (mm?: string, yy?: string) => { if (mm && yy) actions.setOpenDate(card.id, `${yy}-${mm.padStart(2, '0')}-01`); };
  return (
    <Stack role="group" aria-label={`When did you get your ${shortName(card)}?`} spacing={0.5}>
      <Typography variant="body2">When did you get this card?</Typography>
      <Stack direction="row" spacing={1}>
        <TextField select label="Month" size="small" value={m} onChange={e => { setM(e.target.value); save(e.target.value, y); }} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }} sx={{ minWidth: 120 }}>
          <option value="" disabled hidden>Month</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1)}>{monthName(i + 1)}</option>)}
        </TextField>
        <TextField select label="Year" size="small" value={y} onChange={e => { setY(e.target.value); save(m, e.target.value); }} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }} sx={{ minWidth: 100 }}>
          <option value="" disabled hidden>Year</option>
          {Array.from({ length: 30 }, (_, i) => String(ty - i)).map(v => <option key={v} value={v}>{v}</option>)}
        </TextField>
      </Stack>
    </Stack>
  );
}

type Lane = 'monthly' | 'quarterly' | 'semiannual' | 'annual';
const LANES: { value: Lane; label: string }[] = [
  { value: 'monthly', label: 'Every month' }, { value: 'quarterly', label: 'Every 3 months' }, { value: 'semiannual', label: 'Twice a year' }, { value: 'annual', label: 'Once a year' },
];
const keyOf = (i: BenefitInstance) => `${i.card.id}-${i.benefit.id}`;

/** One line you can act on; how to use it opens on tap. */
function Item({ i, groupDate, onToggle }: { i: BenefitInstance; groupDate?: string | null; onToggle: () => void }) {
  const { benefit: b, card } = i;
  const [open, setOpen] = useState(false);
  const id = useId();
  const Icon = benefitIcon(b.name);
  const title = moneyTitle(b);
  const how = b.enrollmentRequired ? 'Turn it on first' : 'How to use it';
  const ends = i.endDate && i.endDate < '9999' && i.endDate !== groupDate ? `ends ${prettyDate(i.endDate, false)}` : null;
  return (
    <ListItem disableGutters divider alignItems="flex-start" sx={{ flexWrap: 'wrap', columnGap: 1 }}>
      <ListItemIcon sx={{ minWidth: 32, mt: 1 }}><Icon /></ListItemIcon>
      <ListItemText sx={{ flex: '1 1 0', minWidth: 0 }}
        primary={<span data-testid="fm-item-title" style={i.used ? { textDecoration: 'line-through' } : undefined}>{title}</span>} slotProps={{ primary: { sx: { fontWeight: 600 } }, secondary: { component: 'div' } }}
        secondary={<>
          <div>{[shortName(card), howOften(b.period, b.resetBasis).replace(/ \(.*\)$/, ''), ends].filter(Boolean).join(', ')}</div>
          {!i.used && <Button size="small" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls={id} aria-label={`${how}: ${title} from ${shortName(card)}`} endIcon={<ExpandMoreIcon sx={{ transform: open ? 'rotate(180deg)' : 'none' }} />} sx={{ ml: -0.625 }}>{how}</Button>}
        </>} />
      {i.usedKey && <Button size="small" variant={i.used ? 'text' : 'outlined'} aria-pressed={i.used} onClick={onToggle} startIcon={i.used ? <CheckIcon /> : undefined} aria-label={`${i.used ? 'Used' : 'I used it'}: ${title} from ${shortName(card)}`} sx={{ mt: 0.75, minHeight: 40, flexShrink: 0 }}>{i.used ? 'Used — undo' : 'I used it'}</Button>}
      {!i.usedKey && <Box sx={{ width: '100%', pl: 5, pb: 1 }}><MonthPicker card={card} /></Box>}
      {!i.used && (
        <Collapse in={open} id={id} unmountOnExit sx={{ width: '100%' }}>
          <Box sx={{ pl: 5, pb: 1 }}>
            {b.enrollmentRequired && <Typography variant="body2" color="warning.main">Needs a quick sign-up first: turn it on once in your {issuerShort(card.issuer)} app.</Typography>}
            <Typography variant="body2">{plainify(b.howToUse ?? b.description)}</Typography>
          </Box>
        </Collapse>
      )}
    </ListItem>
  );
}

function PhoneReminders() {
  const n = useNotifications();
  const toast = useToast();
  if (!n.supported) return null;
  if (n.permission === 'granted') return <Typography variant="body2" color="text.secondary">Phone reminders are on. We’ll remind you a week and a day before money runs out.</Typography>;
  return (
    <Button variant="outlined" startIcon={<NotificationsIcon />} disabled={n.permission === 'denied'}
      onClick={async () => { const p = await n.enable(); toast({ text: p === 'granted' ? 'Phone reminders are on.' : 'Reminders are off. You can turn them on in your phone settings.', tone: p === 'granted' ? 'success' : 'default' }); }}>
      Turn on phone reminders
    </Button>
  );
}

export default function FreeMoneyPage() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const tick = useTick();
  const [only, setOnly] = useState<string | null>(null);
  const [lane, setLane] = useState<Lane | null>(null);
  // Rows ticked a moment ago stay in place briefly, then move to "Done".
  const [recent, setRecent] = useState<Set<string>>(new Set());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const all = useMemo(() => buildInstances(cards, wallet, today).filter(i => i.benefit.valueUsd > 0 && !i.expired), [cards, wallet, today]);
  const left = moneyLeft(cards, wallet, today);
  const month = endsThisMonth(all, today);
  const withMoney = [...new Set(all.map(i => i.card.id))].map(id => all.find(i => i.card.id === id)!.card);
  const inst = all.filter(i => (!only || i.card.id === only) && (!lane || i.benefit.period === lane));
  const open = inst.filter(i => !i.used || recent.has(keyOf(i)));
  const done = inst.filter(i => i.used && !recent.has(keyOf(i)));
  const seen = new Set<string>(); // one month picker per card
  const openShown = open.filter(i => i.usedKey || (!seen.has(i.card.id) && seen.add(i.card.id)));
  const groups = deadlineGroups(openShown, today);
  // Same yearly total as the card pages ("Free money — up to $X a year"), incl. card-year money still waiting for a month.
  const total = left.used + left.remaining + left.missed + left.pendingOpenDate;
  const pct = total > 0 ? Math.round((left.used / total) * 100) : 0;
  const download = () => downloadText('perkpilot-reminders.ics', buildIcs([...benefitEvents(cards, wallet, today), ...debtEvents(wallet.debts ?? [], new Date())], { leadDays: wallet.settings.leadDays, now: new Date(), calName: 'PerkPilot free money reminders' }), 'text/calendar');
  const toggle = (i: BenefitInstance) => {
    if (!i.usedKey) return;
    const k = keyOf(i);
    tick(i); // remembers the day and the dollar value (undo removes both)
    if (!i.used) {
      setRecent(s => new Set(s).add(k));
      timers.current.push(window.setTimeout(() => setRecent(s => { const n = new Set(s); n.delete(k); return n; }), 900));
    }
  };
  const header = <PageHeader title="Free money" what="Your cards pay for certain things. Use each one before it runs out, then tick it off." />;
  if (!wallet.cardIds.length) return <Page>{header}<NoCardsYet why="Add your cards first. Then we’ll show the free money they give you." /></Page>;
  if (!all.length) return (
    <Page>{header}
      <EmptyState title="Your cards don’t give free money like this" action={<LinkButton to="/which-card" variant="outlined">See which card to use</LinkButton>}>That’s OK — they still pay you back when you shop.</EmptyState>
    </Page>
  );
  return (
    <Page>
      {header}
      <MuiCard role="region" aria-label="Your progress"><CardContent>
        <Grid container spacing={{ xs: 2, md: 3 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography sx={{ fontWeight: 600 }}>Ends this month</Typography>
            <Typography variant="h1" component="p" data-testid="ends-this-month" sx={{ color: month.left > 0 ? 'warning.main' : undefined }}>{money100(month.left)}</Typography>
            <Typography color="text.secondary">{month.left > 0 ? `Use it before ${prettyDate(month.end, false)}.` : month.total > 0 ? 'You used all of it. Nice!' : 'Nothing runs out this month.'}</Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Typography>{left.used > 0 ? <>You’ve used <strong>{usd(left.used)}</strong> of <strong data-testid="year-total">{usd(total)}</strong> this year</> : <>Your cards give you up to <strong data-testid="year-total">{usd(total)}</strong> of free money this year</>}</Typography>
            <LinearProgress variant="determinate" value={pct} color="success" aria-label="Free money used this year" aria-valuetext={`${usd(left.used)} of ${usd(total)}`} sx={{ mt: 1 }} />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
              <Button variant="outlined" startIcon={<CalendarAddIcon />} onClick={download}>Add reminders to my calendar</Button>
              <PhoneReminders />
              <Typography variant="body2" color="text.secondary">Your phone will remind you a week before money runs out.</Typography>
            </Stack>
          </Grid>
        </Grid>
      </CardContent></MuiCard>

      <Stack direction="row" spacing={1.5}>
        {withMoney.length > 1 && (
          <TextField select id="fm-card" label="Card" size="small" value={only ?? 'all'} onChange={e => setOnly(e.target.value === 'all' ? null : e.target.value)} slotProps={{ select: { native: true } }} sx={{ flex: 1, minWidth: 0, maxWidth: 260 }}>
            <option value="all">All cards</option>{withMoney.map(c => <option key={c.id} value={c.id}>{shortName(c)}</option>)}
          </TextField>
        )}
        <TextField select id="fm-lane" label="How often" size="small" value={lane ?? 'all'} onChange={e => setLane(e.target.value === 'all' ? null : (e.target.value as Lane))} slotProps={{ select: { native: true } }} sx={{ flex: 1, minWidth: 0, maxWidth: 260 }}>
          <option value="all">All kinds</option>{LANES.filter(l => all.some(i => i.benefit.period === l.value)).map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
        </TextField>
      </Stack>
      {only && <UsageBar cardId={only} />}

      {groups.map(g => {
        const sum = g.items.filter(i => !i.used).reduce((s, i) => s + i.benefit.valueUsd, 0);
        const soon = g.date === month.end;
        return (
          <Section key={g.key} data-testid="fm-group" title={g.label} action={sum > 0 ? <Chip size="small" variant="outlined" color={soon ? 'warning' : 'default'} label={`${money100(sum)} to use`} sx={{ mr: 1 }} /> : undefined}>
            <List aria-label={g.label} disablePadding>{g.items.map(i => <Item key={keyOf(i)} i={i} groupDate={g.date} onToggle={() => toggle(i)} />)}</List>
          </Section>
        );
      })}
      {open.length === 0 && inst.length === 0 && <EmptyState title="Nothing like this right now" role="status">Try another kind, or pick “All kinds”.</EmptyState>}
      {open.length === 0 && inst.length > 0 && <EmptyState title="You used everything for now. Great job!" role="status">New free money shows up here when it comes back.</EmptyState>}
      {done.length > 0 && (
        <Accordion variant="outlined" disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 600 }}>Done <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>{done.length} used, {money100(done.reduce((s, i) => s + i.benefit.valueUsd, 0))}</Box></Typography></AccordionSummary>
          <AccordionDetails><List aria-label="Done" disablePadding>{done.map(i => <Item key={keyOf(i)} i={i} onToggle={() => toggle(i)} />)}</List></AccordionDetails>
        </Accordion>
      )}
      <Typography variant="body2" color="text.secondary">Ticks start fresh when new free money arrives (for example, every month). <Link component={RouterLink} to="/calendar">See the reminders calendar</Link></Typography>
    </Page>
  );
}
