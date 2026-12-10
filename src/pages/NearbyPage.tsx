// Stores near me: one tap asks for location, looks up nearby shops on OpenStreetMap, and shows the best of your cards for each.
// Nothing is requested (no location, no network) until the button is tapped. Results are not stored.
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Flex, List, Segmented, Skeleton, Tag, Typography } from '../components/kit';
import { BellPlus, LocateFixed, Map as MapIcon } from 'lucide-react';
import { Page } from '../components/common';
import { AnswerPanel, Block, EmptyBlock, PageHeader, Sheet, TileIcon } from '../components/blocks';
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
    ? <Button size={size} onClick={() => actions.removeFavourite(favouriteFromStore(s).id)} aria-label={`Saved. Remove: ${s.name}`}>Saved. Remove</Button>
    : <Button size={size} icon={<BellPlus size={16} aria-hidden="true" />} disabled={full} onClick={() => actions.addFavourite(favouriteFromStore(s))} aria-label={`${full ? 'Favourites full (15)' : 'Remind me here'}: ${s.name}`}>{full ? 'Favourites full (15)' : 'Remind me here'}</Button>;
}

function StoreRow({ s }: { s: NearbyStore }) {
  const best = useBest(s);
  return (
    <List.Item actions={[<RemindButton key="r" s={s} size="small" />]} extra={best && (
      <Link to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`}>
        <Flex align="center" gap={8} wrap><CardArt card={best.card} size="sm" /><span>{shortName(best.card)}</span><Tag color="success" style={{ margin: 0 }}>{money100(per100(best))}</Tag><span className="sr-only"> back for every $100 at {s.name}</span></Flex>
      </Link>
    )}>
      <List.Item.Meta avatar={<TileIcon icon={categoryIcon(s.category)} />} title={s.name}
        description={<>{dist(s.distanceM)}{s.address ? ` · ${s.address}` : ''}{s.caveat && <><br /><Typography.Text type="warning">{s.caveat}</Typography.Text></>}</>} />
    </List.Item>
  );
}

function PinSheet({ s, onClose }: { s: NearbyStore | null; onClose: () => void }) {
  const best = useBest(s);
  return (
    <Sheet open={!!s} onClose={onClose} title={s?.name} description={s ? `${dist(s.distanceM)}${s.address ? ` · ${s.address}` : ''}` : undefined}
      footer={s && <RemindButton s={s} />}>
      {s && (best ? <Typography.Paragraph strong>Use your {shortName(best.card)}: {money100(per100(best))} back per $100.</Typography.Paragraph> : <Typography.Paragraph>We don’t have a card match for this store yet.</Typography.Paragraph>)}
      {s?.caveat && <Typography.Paragraph type="warning">{s.caveat}</Typography.Paragraph>}
      {s && <Link to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`}>See why</Link>}
    </Sheet>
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
      <AnswerPanel>
        <Typography.Title level={2} className="h-display" style={{ fontSize: 22, margin: 0 }}>{status === 'done' ? `${stores.length} stores near you` : 'Find stores near me'}</Typography.Title>
        <Typography.Paragraph type="secondary">Uses your phone’s location once, rounded to about 1 km. Shop names come from OpenStreetMap.</Typography.Paragraph>
        <Flex gap={8}>
          <Button type="primary" icon={<LocateFixed size={16} aria-hidden="true" />} loading={busy} onClick={() => request()}>
            {status === 'done' ? 'Look again' : busy ? (status === 'locating' ? 'Finding you…' : 'Looking up stores…') : 'Find stores near me'}
          </Button>
          {busy && <Button ghost onClick={cancel}>Stop</Button>}
        </Flex>
      </AnswerPanel>
      {error && <Alert type="warning" showIcon role="alert" title={error} action={<Link to="/which-card">Pick a store by name</Link>} />}
      {busy && <Block><Skeleton active avatar paragraph={{ rows: 3 }} /></Block>}
      {status === 'done' && (stores.length ? (
        <Block title="Best card for each store" description="Closest first. Tap one to see why."
          extra={mapAsked && <Segmented aria-label="How to show the stores" value={view} onChange={v => setView(v as 'list' | 'map')} options={[{ value: 'list', label: 'List' }, { value: 'map', label: 'Map' }]} />}>
          {!mapAsked && (
            <Flex vertical gap={4} align="flex-start" style={{ marginBottom: 12 }}>
              <Button icon={<MapIcon size={16} aria-hidden="true" />} onClick={() => { setMapAsked(true); setView('map'); }}>Show map</Button>
              <Typography.Text type="secondary">The map loads picture tiles from OpenFreeMap. They see your internet address and which map tiles you look at, nothing else.</Typography.Text>
            </Flex>
          )}
          {mapAsked && view === 'map' && origin && (
            <Suspense fallback={<Skeleton.Node active style={{ width: '100%', height: 300 }}>Loading map</Skeleton.Node>}>
              <NearbyMap origin={origin} stores={stores} isFav={s => isFavourite(wallet.favourites, s)} onSelect={setPin} />
            </Suspense>
          )}
          {(view === 'list' || !mapAsked) ? <List aria-label="Stores near you" dataSource={stores} renderItem={s => <StoreRow key={s.id} s={s} />} /> : <Typography.Text type="secondary">Pins match the stores in the list view. Switch to List to see them as text.</Typography.Text>}
          <Typography.Paragraph type="secondary" style={{ marginTop: 12 }}>Want a phone alert at your favourites? <Link to="/alerts">Set up Store alerts</Link> ({wallet.favourites.length} saved).</Typography.Paragraph>
        </Block>
      ) : <EmptyBlock title="No stores found nearby">Try again somewhere else, or <Link to="/which-card">pick a store by name</Link>.</EmptyBlock>)}
      <PinSheet s={pin} onClose={() => setPin(null)} />
      <Typography.Text type="secondary">Map data <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">{OSM_ATTRIBUTION}</a>, available under the Open Database License.</Typography.Text>
    </Page>
  );
}
