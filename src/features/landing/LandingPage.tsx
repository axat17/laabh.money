// The front page for people who are new here. One job: get them to pick a card. Everything else shows what they'd get.
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Card, CardContent, Divider, Grid, List, ListButton, ListIcon, ListItem, ListText, Stack, Text } from '../../ui';
import { CalcIcon, GiftIcon, HouseIcon, PinIcon, PlaneIcon, TrendingDownIcon } from '../../ui/icons';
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
      <Text variant="h2" component="h2" id="demo-h">Say you have these three cards. Where are you paying?</Text>
      <Stack direction="row" spacing={1} style={{ flexWrap: 'wrap', marginBlock: 16 }}>
        {PLACES.map(id => <ToggleChip key={id} on={at === id} onClick={() => setAt(id)}>{CATEGORY_TILES.find(t => t.id === id)?.label ?? id}</ToggleChip>)}
      </Stack>
      <Text aria-live="polite" data-testid="demo-answer" style={{ marginBottom: 16 }}>Use your <strong>{shortName(best.card)}</strong>. You get about <strong>{money100(per100(best))}</strong> back for every $100.</Text>
      <Card style={{ maxWidth: 640 }}><List aria-label="Example cards, best first">
        {rows.map((r, i) => (
          <ListItem key={r.card.id} divider={i < rows.length - 1} secondaryAction={<Text style={{ fontWeight: i ? 400 : 700 }}>{money100(per100(r))}</Text>}>
            <ListIcon><CardLogo card={r.card} /></ListIcon>
            <ListText primary={shortName(r.card)} bold={!i} />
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
    <Stack spacing={6} style={{ paddingBottom: 32 }}>
      <Grid container spacing={{ xs: 3, md: 8 }} style={{ alignItems: 'center', paddingTop: 48 }}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Text variant="h1" component="h1">Make every swipe count.</Text>
          <Text style={{ marginTop: 12, maxWidth: '34ch' }}>Tell us which credit cards you have. We’ll tell you which one to use, and remind you about free money they give you.</Text>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Card component="section" aria-label="Get started"><CardContent style={{ padding: 24 }}>
            <Stack spacing={2}>
              {has ? <><Text variant="h2" component="h2">Welcome back</Text><LinkButton to="/" size="large" fullWidth>Go to my cards</LinkButton></> : <CardSearch />}
              <Text variant="body2" color="secondary" data-testid="page-what">Free. No sign-up. Your info stays on your phone.</Text>
              {authEnabled && !auth.user && <>
                <Divider>or</Divider>
                <Stack direction="row" spacing={1}>
                  <Button to="/account" variant="outlined" fullWidth>Sign in</Button>
                  <Button to="/account?new=1" variant="outlined" fullWidth>Create an account</Button>
                </Stack>
                <Text variant="body2" color="secondary">An account is optional. It keeps your cards on all your devices.</Text>
              </>}
            </Stack>
          </CardContent></Card>
        </Grid>
      </Grid>

      <Demo />

      <Box component="section" aria-labelledby="does-h">
        <Text variant="h2" component="h2" id="does-h" style={{ marginBottom: 8 }}>What else it does</Text>
        <List inset aria-labelledby="does-h">
          {DOES.map(([Icon, to, title, what], i) => (
            <ListItem key={to} flush divider={i < DOES.length - 1}><ListButton to={to}><ListIcon><Icon color="primary" /></ListIcon><ListText primary={title} secondary={what} bold /></ListButton></ListItem>
          ))}
        </List>
        <RouterLink to="/more" style={{ display: 'inline-flex', alignItems: 'center', marginTop: 8 }}>See every tool</RouterLink>
      </Box>

      <Box component="section" aria-labelledby="catch-h" style={{ maxWidth: 640 }}>
        <Text variant="h2" component="h2" id="catch-h" style={{ marginBottom: 8 }}>What’s the catch?</Text>
        <Text>There isn’t one. PerkPilot has no ads, isn’t paid by any bank, and never asks for a card number or a bank login. Your cards stay on your device unless you choose to make an account.</Text>
      </Box>

      {!has && <Box component="section" aria-label="Pick your cards"><PopularCards /><TellUs kind="missing-card" context="first visit">Can’t find your card? Tell us</TellUs></Box>}
    </Stack>
  );
}
