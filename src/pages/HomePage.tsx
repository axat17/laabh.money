import { lazy, Suspense, useDeferredValue, useMemo, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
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
import { categoryIcon } from '../components/icons';
import { useOwnedCards, useValuationCtx } from '../components/walletUi';
import { buildInstances } from '../lib/benefits';
import { useData } from '../lib/data';
import { compareRates, rateFor } from '../lib/earn';
import { usd } from '../lib/format';
import {
  CATEGORY_TILES, money100, per100, shortName, tileFor,
} from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { searchMerchants } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { PageSkeleton } from '../app/PageSkeleton';
import { useLanding } from '../features/landing/useLanding';
import { ProgressCard } from '../features/habits/ProgressCard';
import { ThisWeek } from '../features/habits/ThisWeek';
import DebtHomeCard from '../features/debt/HomeCard';
import { ScorePanel } from '../features/v5/shared';

const LandingPage = lazy(() => import('../features/landing/LandingPage'));

// ---------------------------------------------------------------- picking cards (after the front page, once there is a first card)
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
    <Section title="Which card should I use?" description="Your best card, and about how much you get back per $100." action={<Link component={RouterLink} to="/which-card" sx={{ mr: 1 }}>All categories</Link>}>
      <List disablePadding>
        {rows.map(({ id, tile, best }) => {
          const Icon = categoryIcon(id);
          return (
            <ListItem key={id} disablePadding divider secondaryAction={best && <Typography sx={{ fontWeight: 700 }}>{money100(per100(best))}</Typography>}>
              <ListItemButton component={RouterLink} to={`/which-card/${id}`} sx={{ px: 0, pr: 10, minHeight: 56 }}>
                <ListItemIcon sx={{ minWidth: 40 }}><Icon /></ListItemIcon>
                <ListItemText primary={tile.label} secondary={best ? shortName(best.card) : undefined} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Section>
  );
}

function Dashboard() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const inst = useMemo(() => buildInstances(cards, wallet, today), [cards, wallet, today]);
  return (
    <Stack spacing={3}>
      <Box component="header">
        <Typography variant="h1" component="h1">Make every swipe count.</Typography>
        <Typography color="text.secondary" data-testid="page-what" sx={{ mt: 0.5 }}>Find the right card for every purchase and never leave free money behind.</Typography>
      </Box>
      <HomeSearch />
      <Grid container spacing={3} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, lg: 6 }}><Stack spacing={3}><ThisWeek inst={inst} today={today} /><WalletRow /></Stack></Grid>
        <Grid size={{ xs: 12, lg: 6 }}><Stack spacing={3}><QuickAnswers today={today} /><ProgressCard /><ScorePanel compact /><DebtHomeCard /></Stack></Grid>
      </Grid>
    </Stack>
  );
}

export default function HomePage() {
  usePageTitle();
  const { wallet } = useWallet();
  // Someone who arrives with no cards stays on the picker until they tap "Done".
  const [onboarding] = useState(() => wallet.cardIds.length === 0);
  const landing = useLanding();
  const loaded = !!(useLocation().state as { loaded?: number } | null)?.loaded; // cards just came from a secret link
  if (landing) return <Suspense fallback={<PageSkeleton />}><LandingPage /></Suspense>;
  return wallet.cardIds.length && (!onboarding || loaded) ? <Dashboard /> : <FirstVisit />;
}
