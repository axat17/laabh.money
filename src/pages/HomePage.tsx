import { lazy, Suspense, useDeferredValue, useMemo, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { IonActionSheet } from '@ionic/react';
import { Button, Grid, IconButton, List, ListButton, ListIcon, ListItem, ListText, SearchPick, Stack, Text } from '../ui';
import { AddIcon, MoreVertIcon } from '../ui/icons';
import { LinkButton, Page, Section, useToast } from '../components/common';
import { CardLogo } from '../components/CardLogo';
import { CardSearch, PopularCards } from '../components/CardChooser';
import { StoreRow } from '../components/StoreRow';
import { TellUs } from '../components/Feedback';
import { categoryIcon } from '../components/icons';
import { useOwnedCards, useValuationCtx } from '../components/walletUi';
import { buildInstances } from '../lib/benefits';
import { useData } from '../lib/data';
import { compareRates, rateFor } from '../lib/earn';
import { usd } from '../lib/format';
import { CATEGORY_TILES, money100, per100, shortName } from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { AnyPlace } from '../components/AnyPlace';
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
  return (
    <Stack spacing={3} style={{ maxWidth: 680, marginInline: 'auto' }}>
      <div>
        <Text variant="h1" id="pitch">Pick your cards</Text>
        <Text color="secondary" data-testid="page-what" style={{ marginTop: 6 }}>Pick them all. Then we’ll tell you which one to use, and remind you about free money. Your info stays on your phone.</Text>
      </div>
      <CardSearch />
      <PopularCards />
      <TellUs kind="missing-card" context="first visit">Can’t find your card? Tell us</TellUs>
      {has && <div style={{ position: 'sticky', bottom: 12, zIndex: 5 }}><LinkButton to="/which-card" size="large" fullWidth>Done — show me my results</LinkButton></div>}
    </Stack>
  );
}

// ---------------------------------------------------------------- dashboard
const QUICK: CategoryId[] = ['groceries', 'dining', 'gas', 'online-shopping', 'flights', 'transit'];

/** "Where are you shopping today?": the way into Which card. Picking a store goes straight to its answer; the button sends what was typed. */
function HomeSearch() {
  const { merchants } = useData();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const q = useDeferredValue(text);
  const found = useMemo(() => (q.trim() ? searchMerchants(merchants, q).slice(0, 8) : []), [merchants, q]);
  const count = `${(Math.floor(merchants.length / 100) * 100).toLocaleString('en-US')}+`;
  const go = () => nav(text.trim() ? `/which-card?q=${encodeURIComponent(text.trim())}` : '/which-card');
  return (
    <section aria-label="Find the best card for a store">
      <Stack component="form" role="search" spacing={1.5} onSubmit={e => { e.preventDefault(); go(); }}>
        <SearchPick<Merchant> id="home-search" label="Where are you shopping today?" helperText={`Type any store or restaurant. We know ${count}.`} value={text} onChange={setText}
          found={found} keyOf={m => m.name} onPick={m => nav(`/which-card/store/${encodeURIComponent(m.name)}`)} row={m => <StoreRow m={m} />} listLabel="Matching stores" below={<AnyPlace typed={q} found={found} />} />
        <Button type="submit" variant="contained" size="large" fullWidth data-primary="">Find my best card</Button>
      </Stack>
    </section>
  );
}

function CardMenu({ id, name, onRemove }: { id: string; name: string; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  return (
    <>
      <IconButton aria-label={`More options for ${name}`} aria-haspopup="menu" onClick={() => setOpen(true)}><MoreVertIcon /></IconButton>
      <IonActionSheet isOpen={open} header={name} onDidDismiss={() => setOpen(false)} buttons={[
        { text: 'See details', handler: () => nav(`/card/${id}`) }, { text: 'Remove', role: 'destructive', handler: onRemove }, { text: 'Cancel', role: 'cancel' },
      ]} />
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
    <Section aria-label="My cards" title="My cards" action={<RouterLink to="/add">View all cards{owned.length > 4 ? ` (${owned.length})` : ''}</RouterLink>}>
      <List aria-label="My cards">
        {owned.slice(0, 4).map(c => (
          <ListItem key={c.id} flush divider secondaryAction={<CardMenu id={c.id} name={shortName(c)} onRemove={() => remove(c.id, shortName(c))} />}>
            <ListButton to={`/card/${c.id}`}>
              <ListIcon><CardLogo card={c} /></ListIcon>
              <ListText primary={shortName(c)} secondary={c.annualFeeUsd ? `${usd(c.annualFeeUsd)} a year` : 'No yearly fee'} bold />
            </ListButton>
          </ListItem>
        ))}
        <ListItem flush><ListButton to="/add" detail={false}><ListIcon><AddIcon color="primary" /></ListIcon><ListText primary={<span className="c-primary">Add another card</span>} /></ListButton></ListItem>
      </List>
    </Section>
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
    <Section title="Which card should I use?" description="Your best card, and about how much you get back per $100." action={<RouterLink to="/which-card">All categories</RouterLink>}>
      <List>
        {rows.map(({ id, tile, best }) => {
          const Icon = categoryIcon(id);
          return (
            <ListItem key={id} flush divider={id !== rows.at(-1)!.id}>
              <ListButton to={`/which-card/${id}`}>
                <ListIcon><Icon color="primary" /></ListIcon>
                <ListText primary={tile.label} secondary={best ? shortName(best.card) : undefined} />
                {best && <strong slot="end">{money100(per100(best))}</strong>}
              </ListButton>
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
  const owned = useOwnedCards();
  const today = useToday();
  const inst = useMemo(() => buildInstances(cards, wallet, today), [cards, wallet, today]);
  return (
    <Page>
      <div><Text variant="h1">Make every swipe count.</Text><Text color="secondary" data-testid="page-what" style={{ marginTop: 6 }}><span>You have {owned.length === 1 ? '1 card' : `${owned.length} cards`}.</span> Tell us where you’re shopping and we’ll pick the best one.</Text></div>
      <HomeSearch />
      <Grid container spacing={3} style={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, lg: 6 }}><Stack spacing={3}><ThisWeek inst={inst} today={today} /><WalletRow /></Stack></Grid>
        <Grid size={{ xs: 12, lg: 6 }}><Stack spacing={3}><QuickAnswers today={today} /><ProgressCard /><ScorePanel compact /><DebtHomeCard /></Stack></Grid>
      </Grid>
    </Page>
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
