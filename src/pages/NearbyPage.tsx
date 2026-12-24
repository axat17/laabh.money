// Stores near me: one tap asks for location, looks up nearby shops on OpenStreetMap, and shows the best of your cards for each.
// Nothing is requested (no location, no network) until the button is tapped. Results are not stored.
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, List, ListIcon, ListItem, ListText, Segment, SegmentButton, Skeleton, Stack, Text } from '../ui';
import { MapIcon, MyLocationIcon } from '../ui/icons';
import { EmptyState, Page, PageHeader, Section } from '../components/common';
import { CardLogo } from '../components/CardLogo';
import { categoryIcon } from '../components/icons';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { canAddFavourite, favouriteFromStore, isFavourite } from '../lib/nearby/favourites';
import { useWallet } from '../lib/useWallet';
import { OSM_ATTRIBUTION, OSM_COPYRIGHT_URL, useNearbyStores, type NearbyStore } from '../lib/nearby';
import { money100, per100, rankForStore, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';

const NearbyMap = lazy(() => import('../components/NearbyMap')); // MapLibre + its CSS: a separate chunk, fetched only after "Show map"

const dist = (m: number) => (m < 160 ? `${Math.round(m * 3.281 / 10) * 10} ft` : `${(m / 1609.34).toFixed(m < 1609 ? 2 : 1)} mi`);

function useBest(s: NearbyStore | null) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  return useMemo(() => (s ? rankForStore(owned, s.merchant ?? { name: s.name, category: s.category, aliases: [], overrides: [] } as never, today, ctx)[0] : undefined), [owned, s, today, ctx]);
}

function RemindButton({ s, size }: { s: NearbyStore; size?: 'small' }) {
  const { wallet, actions } = useWallet();
  const saved = isFavourite(wallet.favourites, s);
  const full = !saved && !canAddFavourite(wallet.favourites);
  return saved
    ? <Button size={size} variant="outlined" onClick={() => actions.removeFavourite(favouriteFromStore(s).id)} aria-label={`Saved. Remove: ${s.name}`}>Saved. Remove</Button>
    : <Button size={size} variant="outlined" disabled={full} onClick={() => actions.addFavourite(favouriteFromStore(s))} aria-label={`${full ? 'Favourites full (15)' : 'Remind me here'}: ${s.name}`}>{full ? 'Favourites full (15)' : 'Remind me here'}</Button>;
}

function StoreRow({ s }: { s: NearbyStore }) {
  const best = useBest(s);
  const Icon = categoryIcon(s.category);
  return (
    <ListItem divider style={{ flexWrap: 'wrap', columnGap: 16, rowGap: 8 }}>
      <ListIcon><Icon /></ListIcon>
      <ListText style={{ flex: '1 1 220px' }} primary={s.name} bold
        secondary={<>{dist(s.distanceM)}{s.address ? `, ${s.address}` : ''}{s.caveat && <Text variant="body2" color="warning">{s.caveat}</Text>}
          {best && (
            <RouterLink to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
              <CardLogo card={best.card} /><span>{shortName(best.card)}</span><Chip size="small" color="success" variant="outlined" label={money100(per100(best))} /><Box component="span" className="sr-only"> back for every $100 at {s.name}</Box>
            </RouterLink>
          )}</>} />
      <RemindButton s={s} size="small" />
    </ListItem>
  );
}

function PinSheet({ s, onClose }: { s: NearbyStore | null; onClose: () => void }) {
  const best = useBest(s);
  return (
    <Dialog open={!!s} onClose={onClose} aria-labelledby="pin-title">
      <DialogTitle id="pin-title">{s?.name}</DialogTitle>
      <DialogContent>
        {s && <Text color="secondary" style={{ marginBottom: 8 }}>{dist(s.distanceM)}{s.address ? `, ${s.address}` : ''}</Text>}
        {s && (best ? <Text style={{ fontWeight: 600 }}>Use your {shortName(best.card)}: {money100(per100(best))} back per $100.</Text> : <Text>We don’t have a card match for this store yet.</Text>)}
        {s?.caveat && <Text color="warning">{s.caveat}</Text>}
        {s && <RouterLink to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`}>See why</RouterLink>}
      </DialogContent>
      <DialogActions>{s && <RemindButton s={s} />}<Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

export default function NearbyPage() {
  const owned = useOwnedCards();
  const { wallet } = useWallet();
  const [view, setView] = useState<'list' | 'map'>('list');
  const [mapAsked, setMapAsked] = useState(false); // nothing from the map host is requested until this is true
  const [pin, setPin] = useState<NearbyStore | null>(null);
  const { status, stores, origin, error, request, cancel } = useNearbyStores();
  const busy = status === 'locating' || status === 'loading';
  const header = <PageHeader title="Stores near me" what="See the best of your cards for the shops around you. We only look up your location when you tap the button, and we don’t keep it." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first. Then we’ll show the best one for each store near you." /></Page>;
  return (
    <Page narrow>
      {header}
      <Card><CardContent>
        <Text variant="h2" component="h2">{status === 'done' ? `${stores.length} stores near you` : 'Find stores near me'}</Text>
        <Text color="secondary" style={{ marginBottom: 16 }}>Uses your phone’s location once, rounded to about 1 km. Shop names come from OpenStreetMap.</Text>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" startIcon={<MyLocationIcon />} disabled={busy} onClick={() => request()}>
            {status === 'done' ? 'Look again' : busy ? (status === 'locating' ? 'Finding you…' : 'Looking up stores…') : 'Find stores near me'}
          </Button>
          {busy && <Button variant="outlined" onClick={cancel}>Stop</Button>}
        </Stack>
      </CardContent></Card>
      {error && <Alert severity="warning" role="alert" action={<RouterLink to="/which-card">Pick a store by name</RouterLink>}>{error}</Alert>}
      {busy && <Card><CardContent><Skeleton width="60%" /><Skeleton /><Skeleton /></CardContent></Card>}
      {status === 'done' && (stores.length ? (
        <Section title="Best card for each store" description="Closest first. Tap one to see why."
          action={mapAsked && <Segment aria-label="How to show the stores" value={view} onChange={(_, v: 'list' | 'map' | null) => v && setView(v)} style={{ marginRight: 8 }}><SegmentButton value="list">List</SegmentButton><SegmentButton value="map">Map</SegmentButton></Segment>}>
          {!mapAsked && (
            <Stack spacing={0.5} style={{ alignItems: 'flex-start', marginBottom: 12 }}>
              <Button variant="outlined" startIcon={<MapIcon />} onClick={() => { setMapAsked(true); setView('map'); }}>Show map</Button>
              <Text variant="body2" color="secondary">The map loads picture tiles from OpenFreeMap. They see your internet address and which map tiles you look at, nothing else.</Text>
            </Stack>
          )}
          {mapAsked && view === 'map' && origin && (
            <Suspense fallback={<Skeleton height={300} aria-label="Loading map" />}>
              <NearbyMap origin={origin} stores={stores} isFav={s => isFavourite(wallet.favourites, s)} onSelect={setPin} />
            </Suspense>
          )}
          {(view === 'list' || !mapAsked) ? <List aria-label="Stores near you">{stores.map(s => <StoreRow key={s.id} s={s} />)}</List> : <Text color="secondary">Pins match the stores in the list view. Switch to List to see them as text.</Text>}
          <Text color="secondary" style={{ marginTop: 12 }}>Want a phone alert at your favourites? <RouterLink to="/alerts">Set up Store alerts</RouterLink> ({wallet.favourites.length} saved).</Text>
        </Section>
      ) : <EmptyState title="No stores found nearby">Try again somewhere else, or <RouterLink to="/which-card">pick a store by name</RouterLink>.</EmptyState>)}
      <PinSheet s={pin} onClose={() => setPin(null)} />
      <Text variant="body2" color="secondary">Map data <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">{OSM_ATTRIBUTION}</a>, available under the Open Database License.</Text>
    </Page>
  );
}
