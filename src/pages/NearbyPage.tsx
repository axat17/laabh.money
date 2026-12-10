// Stores near me: one tap asks for location, looks up nearby shops on OpenStreetMap, and shows the best of your cards for each.
// Nothing is requested (no location, no network) until the button is tapped. Results are not stored.
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import MapIcon from '@mui/icons-material/MapOutlined';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import { EmptyState, Page, PageHeader, Section } from '../components/common';
import { CardArt } from '../components/CardArt';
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
    <ListItem divider disableGutters alignItems="flex-start" sx={{ flexWrap: 'wrap', columnGap: 2, rowGap: 1 }}>
      <ListItemIcon sx={{ minWidth: 40, mt: 1 }}><Icon /></ListItemIcon>
      <ListItemText sx={{ flex: '1 1 220px' }} primary={s.name} slotProps={{ primary: { sx: { fontWeight: 600 } }, secondary: { component: 'div' } }}
        secondary={<>{dist(s.distanceM)}{s.address ? `, ${s.address}` : ''}{s.caveat && <Typography variant="body2" color="warning.main">{s.caveat}</Typography>}
          {best && (
            <Link component={RouterLink} to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`} sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
              <CardArt card={best.card} size="sm" /><span>{shortName(best.card)}</span><Chip size="small" color="success" variant="outlined" label={money100(per100(best))} /><Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> back for every $100 at {s.name}</Box>
            </Link>
          )}</>} />
      <RemindButton s={s} size="small" />
    </ListItem>
  );
}

function PinSheet({ s, onClose }: { s: NearbyStore | null; onClose: () => void }) {
  const best = useBest(s);
  return (
    <Dialog open={!!s} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="pin-title">
      <DialogTitle id="pin-title">{s?.name}</DialogTitle>
      <DialogContent>
        {s && <Typography color="text.secondary" sx={{ mb: 1 }}>{dist(s.distanceM)}{s.address ? `, ${s.address}` : ''}</Typography>}
        {s && (best ? <Typography sx={{ fontWeight: 600 }}>Use your {shortName(best.card)}: {money100(per100(best))} back per $100.</Typography> : <Typography>We don’t have a card match for this store yet.</Typography>)}
        {s?.caveat && <Typography color="warning.main">{s.caveat}</Typography>}
        {s && <Link component={RouterLink} to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`}>See why</Link>}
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
        <Typography variant="h2" component="h2">{status === 'done' ? `${stores.length} stores near you` : 'Find stores near me'}</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>Uses your phone’s location once, rounded to about 1 km. Shop names come from OpenStreetMap.</Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" startIcon={<MyLocationIcon />} disabled={busy} onClick={() => request()}>
            {status === 'done' ? 'Look again' : busy ? (status === 'locating' ? 'Finding you…' : 'Looking up stores…') : 'Find stores near me'}
          </Button>
          {busy && <Button variant="outlined" onClick={cancel}>Stop</Button>}
        </Stack>
      </CardContent></Card>
      {error && <Alert severity="warning" role="alert" action={<Link component={RouterLink} to="/which-card">Pick a store by name</Link>}>{error}</Alert>}
      {busy && <Card><CardContent><Skeleton variant="text" width="60%" /><Skeleton variant="text" /><Skeleton variant="text" /></CardContent></Card>}
      {status === 'done' && (stores.length ? (
        <Section title="Best card for each store" description="Closest first. Tap one to see why."
          action={mapAsked && <ToggleButtonGroup exclusive size="small" aria-label="How to show the stores" value={view} onChange={(_, v: 'list' | 'map' | null) => v && setView(v)} sx={{ mr: 1 }}><ToggleButton value="list">List</ToggleButton><ToggleButton value="map">Map</ToggleButton></ToggleButtonGroup>}>
          {!mapAsked && (
            <Stack spacing={0.5} sx={{ alignItems: 'flex-start', mb: 1.5 }}>
              <Button variant="outlined" startIcon={<MapIcon />} onClick={() => { setMapAsked(true); setView('map'); }}>Show map</Button>
              <Typography variant="body2" color="text.secondary">The map loads picture tiles from OpenFreeMap. They see your internet address and which map tiles you look at, nothing else.</Typography>
            </Stack>
          )}
          {mapAsked && view === 'map' && origin && (
            <Suspense fallback={<Skeleton variant="rounded" height={300} aria-label="Loading map" />}>
              <NearbyMap origin={origin} stores={stores} isFav={s => isFavourite(wallet.favourites, s)} onSelect={setPin} />
            </Suspense>
          )}
          {(view === 'list' || !mapAsked) ? <List aria-label="Stores near you" disablePadding>{stores.map(s => <StoreRow key={s.id} s={s} />)}</List> : <Typography color="text.secondary">Pins match the stores in the list view. Switch to List to see them as text.</Typography>}
          <Typography color="text.secondary" sx={{ mt: 1.5 }}>Want a phone alert at your favourites? <Link component={RouterLink} to="/alerts">Set up Store alerts</Link> ({wallet.favourites.length} saved).</Typography>
        </Section>
      ) : <EmptyState title="No stores found nearby">Try again somewhere else, or <Link component={RouterLink} to="/which-card">pick a store by name</Link>.</EmptyState>)}
      <PinSheet s={pin} onClose={() => setPin(null)} />
      <Typography variant="body2" color="text.secondary">Map data <Link href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">{OSM_ATTRIBUTION}</Link>, available under the Open Database License.</Typography>
    </Page>
  );
}
