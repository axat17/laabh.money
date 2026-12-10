import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import SearchIcon from '@mui/icons-material/Search';
import { LinkButton, Section, useToast } from '../components/common';
import { CardArt, PictureNote } from '../components/CardArt';
import { CardSearch, PopularCards } from '../components/CardChooser';
import { TellUs } from '../components/Feedback';
import { benefitIcon, categoryIcon } from '../components/icons';
import { useOwnedCards, useValuationCtx } from '../components/walletUi';
import { buildInstances, moneyLeft, walletSummary } from '../lib/benefits';
import { useData } from '../lib/data';
import { diffDays, prettyDate } from '../lib/dates';
import { compareRates, rateFor } from '../lib/earn';
import { usd } from '../lib/format';
import {
  CATEGORY_TILES, deadlineSentence, endsIn, endsThisMonth, money100, moneyTitle, nextDeadline, per100, shortName, tileFor, tipOfDay, upcomingDeadlines,
} from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { searchMerchants } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { moreToGet } from '../lib/v5/moreToGet';
import { TodayPanel } from '../features/v5/TodayPanel';
import DebtHomeCard from '../features/debt/HomeCard';
import { ScorePanel, UsageBar, useSpend } from '../features/v5/shared';

function Stat({ title, value, ...rest }: { title: ReactNode; value: ReactNode; 'data-testid'?: string }) {
  return <Box {...rest}><Typography variant="body2" color="text.secondary">{title}</Typography><Typography variant="h2" component="p" sx={{ fontVariantNumeric: 'tabular-nums' }}>{value}</Typography></Box>;
}

// ---------------------------------------------------------------- first visit
function FirstVisit() {
  const { wallet } = useWallet();
  const has = wallet.cardIds.length > 0;
  const theme = useTheme();
  const phone = !useMediaQuery(theme.breakpoints.up('md'));
  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Box>
              <Typography sx={{ fontWeight: 600 }} color="primary.dark">Make every swipe count.</Typography>
              <Typography variant="h1" component="h1" id="pitch" sx={{ fontSize: { xs: '1.375rem', md: '1.75rem' }, mt: 0.5, mb: 1, maxWidth: '40ch' }}>Tell us which credit cards you have. We’ll tell you which card to use, and remind you about free money your cards give you.</Typography>
              <Typography color="text.secondary" data-testid="page-what">Free. No sign-up. Your info stays on your phone.</Typography>
            </Box>
            <CardSearch />
            {!phone && <Stepper activeStep={has ? 1 : 0} aria-label="How it works"><Step><StepLabel>Pick your cards</StepLabel></Step><Step><StepLabel>See which card to use</StepLabel></Step><Step><StepLabel>Get free-money reminders</StepLabel></Step></Stepper>}
          </Stack>
        </CardContent>
      </Card>
      <Card><CardContent><PopularCards /></CardContent></Card>
      <Card>
        <List aria-label="Good to know">
          {[['Free', 'No ads. Not part of any bank.'], ['No sign-up', 'No account, no email needed.'], ['Stays on your device', 'We never see your cards.']].map(([t, d]) => (
            <ListItem key={t}><ListItemText primary={t} secondary={d} slotProps={{ primary: { sx: { fontWeight: 600 } } }} /></ListItem>
          ))}
        </List>
      </Card>
      <TellUs kind="missing-card" context="first visit">Can’t find your card? Tell us</TellUs>
      {has && (
        <Box sx={{ position: 'sticky', bottom: `calc(${phone ? 72 : 16}px + env(safe-area-inset-bottom))`, zIndex: 'fab' }}>
          <LinkButton to="/which-card" size={phone ? 'large' : 'medium'} fullWidth={phone}>Done — show me my results</LinkButton>
        </Box>
      )}
    </Stack>
  );
}

// ---------------------------------------------------------------- dashboard
const QUICK: CategoryId[] = ['groceries', 'dining', 'gas', 'online-shopping', 'flights', 'transit'];
type Inst = ReturnType<typeof buildInstances>;

function MonthHero({ inst, today }: { inst: Inst; today: string }) {
  // Same definition and number as the first group on Free money ("Use before Dec 31 · ends this month").
  const m = endsThisMonth(inst, today);
  const next = nextDeadline(inst, today);
  const hasFree = inst.some(i => i.benefit.valueUsd > 0);
  let headline: ReactNode, sub: ReactNode;
  if (!hasFree) { headline = 'Your cards don’t give any free money — that’s OK'; sub = 'Use “Which card?” to get the most back when you shop.'; }
  else if (m.total === 0) { headline = 'No free money ends this month'; sub = next ? 'Your next free money runs out later — see below.' : 'All your free money is used for now. Nice!'; }
  else if (m.left === 0) { headline = `You used all ${money100(m.total)} that ends this month. Nice!`; sub = 'More free money comes back soon.'; }
  else { headline = <>You have <Box component="span" sx={{ color: 'success.main' }}>{money100(m.left)}</Box> of free money that ends this month</>; sub = m.used > 0 ? `You’ve used ${money100(m.used)} of ${money100(m.total)} so far.` : `Use it before ${prettyDate(m.end, false)} — tick it off when you do.`; }
  const pct = m.total > 0 ? Math.round((m.used / m.total) * 100) : 0;
  return (
    <Section title="This month">
      <Stack spacing={1.5}>
        <Box data-testid="month-money">
          <Typography variant="h3" component="p">{headline}</Typography>
          <Typography color="text.secondary">{sub}</Typography>
        </Box>
        {m.total > 0 && <>
          <LinearProgress variant="determinate" value={pct} color="success" aria-label="Free money that ends this month, used" aria-valuetext={`${money100(m.used)} of ${money100(m.total)} used`} />
          <Stack direction="row" spacing={4} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Stat title="Used" value={money100(m.used)} />
            <Stat title="Ends this month" value={money100(m.left)} data-testid="home-ends-this-month" />
            <Stat title="Last day" value={prettyDate(m.end, false)} />
          </Stack>
        </>}
        {next && (
          <Typography><strong>{deadlineSentence(next)}</strong>, {prettyDate(next.date, false)} <Chip size="small" color="warning" variant="outlined" label={`${Math.max(0, next.days)} ${next.days === 1 ? 'day' : 'days'}`} sx={{ ml: 0.5 }} /></Typography>
        )}
        <Box><LinkButton to="/free-money" variant="outlined">See my free money</LinkButton></Box>
      </Stack>
    </Section>
  );
}

/** "Where are you shopping today?": the way into Which card. Picking a store goes straight to its answer; the button sends what was typed. */
function HomeSearch() {
  const { merchants, categoryById } = useData();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const q = useDeferredValue(text);
  const found = useMemo(() => (q.trim() ? searchMerchants(merchants, q).slice(0, 8) : []), [merchants, q]);
  const count = `${(Math.floor(merchants.length / 100) * 100).toLocaleString('en-US')}+`;
  const go = () => nav(text.trim() ? `/which-card?q=${encodeURIComponent(text.trim())}` : '/which-card');
  return (
    <Box component="section" aria-label="Find the best card for a store">
      <Stack component="form" role="search" spacing={1} direction={{ xs: 'column', sm: 'row' }} onSubmit={e => { e.preventDefault(); go(); }} sx={{ alignItems: { sm: 'flex-start' } }}>
        <Autocomplete<Merchant, false, false, true> freeSolo fullWidth autoHighlight options={found} inputValue={text} filterOptions={x => x} getOptionLabel={m => (typeof m === 'string' ? m : m.name)}
          onInputChange={(_, v) => setText(v)} onChange={(_, m) => { if (m && typeof m !== 'string') nav(`/which-card/store/${encodeURIComponent(m.name)}`); }}
          renderOption={(props, m) => {
            const { key, ...rest } = props as typeof props & { key: string };
            const Icon = categoryIcon(m.category);
            return <Box component="li" key={key} {...rest} sx={{ gap: 1.5 }}><Icon color="action" /><Box sx={{ minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 600 }}>{m.name}</Typography><Typography variant="body2" color="text.secondary" noWrap>{tileFor(m.category)?.label ?? categoryById(m.category)?.label}</Typography></Box></Box>;
          }}
          renderInput={params => (
            <TextField {...params} label="Where are you shopping today?" id="home-search" helperText={`Search ${count} stores, like Costco, Uber or Amazon.`} slotProps={{
              ...params.slotProps, input: { ...params.slotProps.input, startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }, htmlInput: { ...params.slotProps.htmlInput, enterKeyHint: 'search' },
            }} />
          )} />
        <Button type="submit" variant="contained" size="large" data-primary="" sx={{ flexShrink: 0, minHeight: 56, whiteSpace: 'nowrap' }}>Find my best card</Button>
      </Stack>
    </Box>
  );
}

/** The one thing most worth doing next: soonest-ending free money (amber when it ends within 30 days), else the biggest "More you can get" tip. */
function NextOpportunity({ inst, today }: { inst: Inst; today: string }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const { wallet } = useWallet();
  const { spend } = useSpend();
  const next = nextDeadline(inst, today);
  const tips = useMemo(() => moreToGet({ owned, wallet, spend, today, ctx, creditPct: wallet.settings.creditUsagePct }), [owned, wallet, spend, today, ctx]);
  const best = [...tips.all].sort((a, b) => b.valueUsd - a.valueUsd)[0];
  let label: string, title: string, body: string, to: string, cta: string;
  if (next) { label = 'Expiring free money'; title = deadlineSentence(next); body = `Use it before ${prettyDate(next.date, false)} (${Math.max(0, next.days)} ${next.days === 1 ? 'day' : 'days'} left). Tick it off when you do.`; to = '/free-money'; cta = 'See my free money'; }
  else if (best) { label = 'Your next opportunity'; title = best.title; body = best.body; to = best.to; cta = 'See how'; }
  else { label = 'Your next opportunity'; title = 'You’re all set for now'; body = 'Nothing runs out soon. Check which card is best at your next store.'; to = '/which-card'; cta = 'Which card should I use?'; }
  const urgent = !!next && next.days <= 30;
  return (
    <Card role="region" aria-label="Your next opportunity" data-testid="next-opportunity" sx={urgent ? { borderColor: 'warning.main' } : undefined}>
      <CardContent>
        <Typography variant="body2" sx={{ fontWeight: 600 }} color={urgent ? 'warning.main' : 'primary.dark'}>{label}</Typography>
        <Typography variant="h2" component="h2" sx={{ mt: 0.5 }}>{title}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>{body}</Typography>
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2 }}><LinkButton to={to} variant="outlined">{cta}</LinkButton></CardActions>
    </Card>
  );
}

function CardMenu({ id, name, onRemove }: { id: string; name: string; onRemove: () => void }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton aria-label={`More options for ${name}`} aria-haspopup="menu" onClick={e => setAnchor(e.currentTarget)}><MoreVertIcon /></IconButton>
      <Menu open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}>
        <MenuItem component={RouterLink} to={`/card/${id}`} onClick={() => setAnchor(null)}>See details</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); onRemove(); }} sx={{ color: 'error.main' }}>Remove</MenuItem>
      </Menu>
    </>
  );
}

function WalletRow() {
  const owned = useOwnedCards();
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const remove = (id: string, name: string) => {
    const before = wallet;
    actions.removeCard(id);
    toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
  };
  return (
    <Box component="section" aria-labelledby="my-cards-h">
      <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-end', mb: 1 }}>
        <Box>
          <Typography variant="h2" component="h2" id="my-cards-h">My cards</Typography>
          <Typography variant="body2" color="text.secondary">You have {owned.length} {owned.length === 1 ? 'card' : 'cards'}. Tap a card to see what it gives you.</Typography>
        </Box>
        <Link component={RouterLink} to="/add" sx={{ flexShrink: 0, minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>View all cards{owned.length > 4 ? ` (${owned.length})` : ''}</Link>
      </Stack>
      <Grid container spacing={1.5} component="ul" aria-label="My cards" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {owned.slice(0, 4).map(c => (
          <Grid component="li" key={c.id} size={{ xs: 6, md: 6 }}>
            <Card>
              <CardActionArea component={RouterLink} to={`/card/${c.id}`} sx={{ p: 1 }}>
                <CardArt card={c} />
                <Typography noWrap sx={{ fontWeight: 600, mt: 1 }}>{shortName(c)}</Typography>
                <Typography variant="caption" color="text.secondary">{c.annualFeeUsd ? `${usd(c.annualFeeUsd)} a year` : 'No yearly fee'}</Typography>
              </CardActionArea>
              <CardActions sx={{ justifyContent: 'flex-end', py: 0 }}><CardMenu id={c.id} name={shortName(c)} onRemove={() => remove(c.id, shortName(c))} /></CardActions>
            </Card>
          </Grid>
        ))}
        {owned.length <= 3 && <Grid component="li" size={{ xs: 6, md: 6 }}>
          <Button component={RouterLink} to="/add" variant="outlined" startIcon={<AddIcon />} sx={{ width: '100%', minHeight: 96 }}>Add another card</Button>
        </Grid>}
      </Grid>
      <PictureNote />
    </Box>
  );
}

function QuickAnswers({ today }: { today: string }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const rows = useMemo(() => QUICK.map(id => {
    const best = owned.map(c => rateFor(c, id, today, ctx)).sort((a, b) => compareRates(a, b, 'value'))[0];
    return { id, tile: CATEGORY_TILES.find(t => t.id === id)!, best };
  }), [owned, today, ctx]);
  return (
    <Section title="Which card should I use?" description="Best card from the cards you have, in dollars back per $100 spent (usual rate, before caps)." action={<Link component={RouterLink} to="/which-card" sx={{ mr: 1 }}>All categories</Link>}>
      <List disablePadding>
        {rows.map(({ id, tile, best }) => {
          const Icon = categoryIcon(id);
          return (
            <ListItem key={id} disableGutters divider secondaryAction={best && <Typography sx={{ fontWeight: 700 }}>{money100(per100(best))}</Typography>}>
              <ListItemButton component={RouterLink} to={`/which-card/${id}`} sx={{ pr: 10 }}>
                <ListItemIcon><Icon /></ListItemIcon>
                <ListItemText primary={tile.label} secondary={best ? shortName(best.card) : undefined} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Section>
  );
}

function ComingUp({ inst, today }: { inst: Inst; today: string }) {
  const items = upcomingDeadlines(inst, today, 5);
  return (
    <Section title="Coming up" description="Free money that runs out soon." action={<Link component={RouterLink} to="/calendar" sx={{ mr: 1 }}>Calendar</Link>}>
      {items.length ? (
        <List disablePadding>
          {items.map(i => {
            const days = diffDays(today, i.endDate!);
            const Icon = benefitIcon(i.benefit.name);
            return (
              <ListItem key={i.usedKey!} disableGutters divider>
                <ListItemIcon sx={{ minWidth: 40, color: days <= 14 ? 'warning.main' : undefined }}><Icon /></ListItemIcon>
                <ListItemText primary={moneyTitle(i.benefit)} secondary={`${prettyDate(i.endDate!, false)}, ${endsIn(days).replace(/^ends /, '')}. From your ${shortName(i.card)}`} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
              </ListItem>
            );
          })}
        </List>
      ) : <Typography color="text.secondary">Nothing runs out soon. You’re all set for now.</Typography>}
    </Section>
  );
}

function YearStats({ today }: { today: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const ml = useMemo(() => moneyLeft(cards, wallet, today), [cards, wallet, today]);
  const fees = useMemo(() => walletSummary(cards, wallet.cardIds).totalFees, [cards, wallet.cardIds]);
  return (
    <Section title={`${today.slice(0, 4)} so far`}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Stat title="Used this year" value={usd(ml.used)} />
          <Stat title="Still to use this year" value={usd(ml.remaining)} />
          <Stat title="Yearly fees" value={usd(fees)} />
        </Stack>
        {ml.used + ml.remaining > 0 && <UsageBar />}
      </Stack>
    </Section>
  );
}

function Dashboard() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const owned = useOwnedCards();
  const today = useToday();
  const inst = useMemo(() => buildInstances(cards, wallet, today), [cards, wallet, today]);
  const left = useMemo(() => moneyLeft(cards, wallet, today), [cards, wallet, today]);
  const tip = tipOfDay(inst, today);
  const year = today.slice(0, 4);
  return (
    <Stack spacing={3}>
      <Box component="header">
        <Typography variant="h1" component="h1">Make every swipe count.</Typography>
        <Typography color="text.secondary" data-testid="page-what" sx={{ mt: 0.5 }}>Find the right card for every purchase and never leave free money behind.</Typography>
      </Box>
      <HomeSearch />
      <Grid container spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, lg: 6 }}><Stack spacing={3}><NextOpportunity inst={inst} today={today} /><WalletRow /></Stack></Grid>
        <Grid size={{ xs: 12, lg: 6 }}><QuickAnswers today={today} /></Grid>
      </Grid>
      <Grid container spacing={2}>
        <Grid size={6}><Card data-testid="stat-cards"><CardContent><Stat title={owned.length === 1 ? 'Card you have' : 'Cards you have'} value={owned.length} /></CardContent></Card></Grid>
        <Grid size={6}><Card data-testid="stat-free-money"><CardContent><Box sx={{ '& p': { color: 'success.main' } }}><Stat title={`Free money still to use in ${year}`} value={usd(left.remaining)} /></Box></CardContent></Card></Grid>
      </Grid>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 7 }}><Stack spacing={2}><MonthHero inst={inst} today={today} /><TodayPanel /></Stack></Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2}>
            <ComingUp inst={inst} today={today} />
            <YearStats today={today} />
            <ScorePanel compact />
            <DebtHomeCard />
            {tip ? <Alert severity="info"><Typography sx={{ fontWeight: 600 }}>Tip of the day</Typography>{tip}</Alert> : <Alert severity="success" icon={false}>Nothing to tick off right now</Alert>}
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}

export default function HomePage() {
  usePageTitle();
  const { wallet } = useWallet();
  // Someone who arrives with no cards stays on the picker until they tap "Done".
  const [onboarding] = useState(() => wallet.cardIds.length === 0);
  const loaded = !!(useLocation().state as { loaded?: number } | null)?.loaded; // cards just came from a secret link
  return wallet.cardIds.length && (!onboarding || loaded) ? <Dashboard /> : <FirstVisit />;
}
