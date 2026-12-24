// The front page for people who are new here. One job: get them to pick a card. Everything else shows what they'd get.
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CalcIcon from '@mui/icons-material/CalculateOutlined';
import GiftIcon from '@mui/icons-material/CardGiftcardOutlined';
import HouseIcon from '@mui/icons-material/HolidayVillageOutlined';
import PinIcon from '@mui/icons-material/PlaceOutlined';
import PlaneIcon from '@mui/icons-material/FlightOutlined';
import TrendingDownIcon from '@mui/icons-material/TrendingDownOutlined';
import { CardLogo } from '../../components/CardLogo';
import { CardSearch, PopularCards } from '../../components/CardChooser';
import { LinkButton, ToggleChip } from '../../components/common';
import { TellUs } from '../../components/Feedback';
import { useValuationCtx } from '../../components/walletUi';
import { authEnabled } from '../../lib/auth/config';
import { useAuth } from '../../lib/auth/useAuth';
import { useData } from '../../lib/data';
import { compareRates, rateFor } from '../../lib/earn';
import { CATEGORY_TILES, money100, per100, shortName } from '../../lib/plain';
import type { CategoryId } from '../../lib/schema';
import { usePageTitle } from '../../lib/usePageTitle';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';

const SAMPLE = ['amex-gold', 'chase-sapphire-preferred', 'citi-double-cash'];
const PLACES: CategoryId[] = ['groceries', 'dining', 'gas', 'flights', 'online-shopping'];

/** A working example with real card facts: pick where you're paying, see which of three cards wins. */
function Demo() {
  const { cards } = useData();
  const ctx = useValuationCtx();
  const today = useToday();
  const [at, setAt] = useState<CategoryId>('groceries');
  const rows = useMemo(() => SAMPLE.map(id => cards.find(c => c.id === id)).filter(c => !!c).map(c => rateFor(c, at, today, ctx)).sort((a, b) => compareRates(a, b, 'value')), [cards, at, today, ctx]);
  if (!rows.length) return null;
  const best = rows[0];
  return (
    <Box component="section" aria-labelledby="demo-h">
      <Typography variant="h2" component="h2" id="demo-h" sx={{ fontSize: { xs: '1.5rem', md: '2rem' } }}>Say you have these three cards. Where are you paying?</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', my: 2 }}>
        {PLACES.map(id => <ToggleChip key={id} on={at === id} onClick={() => setAt(id)}>{CATEGORY_TILES.find(t => t.id === id)?.label ?? id}</ToggleChip>)}
      </Stack>
      <Typography aria-live="polite" data-testid="demo-answer" sx={{ fontSize: '1.125rem', mb: 2 }}>Use your <strong>{shortName(best.card)}</strong>. You get about <strong>{money100(per100(best))}</strong> back for every $100.</Typography>
      <Card sx={{ maxWidth: 640 }}><List disablePadding aria-label="Example cards, best first">
        {rows.map((r, i) => (
          <ListItem key={r.card.id} divider={i < rows.length - 1} secondaryAction={<Typography sx={{ fontWeight: i ? 400 : 700, fontVariantNumeric: 'tabular-nums' }}>{money100(per100(r))}</Typography>}>
            <ListItemIcon sx={{ minWidth: 52 }}><CardLogo card={r.card} /></ListItemIcon>
            <ListItemText primary={shortName(r.card)} slotProps={{ primary: { sx: { fontWeight: i ? 400 : 700, pr: 5 } } }} />
          </ListItem>
        ))}
      </List></Card>
    </Box>
  );
}

const DOES = [
  [GiftIcon, '/free-money', 'Free money you’d forget', 'Reminders to use what your cards already give you, before it runs out.'],
  [PinIcon, '/near-me', 'Stores near you', 'The best of your cards for the shops around you.'],
  [PlaneIcon, '/transfers', 'Points into flights', 'See which airlines and hotels your points can become.'],
  [TrendingDownIcon, '/payoff', 'A way out of debt', 'The cheapest order to pay off your cards and loans.'],
  [HouseIcon, '/buy-a-home', 'The real cost of a home', 'Every fee and tax, in all 50 states and DC.'],
  [CalcIcon, '/calculators', 'Simple calculators', 'Loans, cars, savings, retirement, pay and tips.'],
] as const;

export default function LandingPage() {
  usePageTitle();
  const { wallet } = useWallet();
  const auth = useAuth();
  const has = wallet.cardIds.length > 0;
  return (
    <Stack spacing={{ xs: 6, md: 10 }} sx={{ pb: { xs: 4, md: 8 } }}>
      <Grid container spacing={{ xs: 3, md: 8 }} sx={{ alignItems: 'center', pt: { md: 6 } }}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Typography variant="h1" component="h1" sx={{ fontSize: { xs: '2.25rem', md: '4rem' }, lineHeight: 1.05, letterSpacing: '-0.02em', textWrap: 'balance' }}>Make every swipe count.</Typography>
          <Typography sx={{ fontSize: { xs: '1.0625rem', md: '1.375rem' }, mt: { xs: 1.5, md: 3 }, maxWidth: '34ch' }}>Tell us which credit cards you have. We’ll tell you which one to use, and remind you about free money they give you.</Typography>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Card component="section" aria-label="Get started"><CardContent sx={{ p: { md: 3 } }}>
            <Stack spacing={2}>
              {has ? <><Typography variant="h2" component="h2">Welcome back</Typography><LinkButton to="/" size="large" fullWidth>Go to my cards</LinkButton></> : <CardSearch />}
              <Typography variant="body2" color="text.secondary" data-testid="page-what">Free. No sign-up. Your info stays on your phone.</Typography>
              {authEnabled && !auth.user && <>
                <Divider>or</Divider>
                <Stack direction="row" spacing={1}>
                  <Button component={RouterLink} to="/account" variant="outlined" fullWidth>Sign in</Button>
                  <Button component={RouterLink} to="/account?new=1" variant="outlined" fullWidth>Create an account</Button>
                </Stack>
                <Typography variant="body2" color="text.secondary">An account is optional. It keeps your cards on all your devices.</Typography>
              </>}
            </Stack>
          </CardContent></Card>
        </Grid>
      </Grid>

      <Demo />

      <Box component="section" aria-labelledby="does-h">
        <Typography variant="h2" component="h2" id="does-h" sx={{ fontSize: { xs: '1.5rem', md: '2rem' }, mb: 1 }}>What else it does</Typography>
        <Grid container columnSpacing={6} component={List} aria-labelledby="does-h">
          {DOES.map(([Icon, to, title, what]) => (
            <Grid component={ListItem} disablePadding key={to} size={{ xs: 12, md: 6 }}><ListItemButton component={RouterLink} to={to} divider sx={{ px: 1, py: 1.5 }}>
              <ListItemIcon><Icon color="primary" /></ListItemIcon><ListItemText primary={title} secondary={what} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
            </ListItemButton></Grid>
          ))}
        </Grid>
        <Link component={RouterLink} to="/more" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, mt: 1 }}>See every tool</Link>
      </Box>

      <Box component="section" aria-labelledby="catch-h" sx={{ maxWidth: 640 }}>
        <Typography variant="h2" component="h2" id="catch-h" sx={{ fontSize: { xs: '1.5rem', md: '2rem' }, mb: 1 }}>What’s the catch?</Typography>
        <Typography>There isn’t one. PerkPilot has no ads, isn’t paid by any bank, and never asks for a card number or a bank login. Your cards stay on your device unless you choose to make an account.</Typography>
      </Box>

      {!has && <Box component="section" aria-label="Pick your cards"><PopularCards /><TellUs kind="missing-card" context="first visit">Can’t find your card? Tell us</TellUs></Box>}
    </Stack>
  );
}
