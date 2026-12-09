// Stores near me: one tap asks for location, looks up nearby shops on OpenStreetMap, and shows the best of your cards for each.
// Nothing is requested (no location, no network) until the button is tapped. Results are not stored.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Flex, List, Skeleton, Tag, Typography } from 'antd';
import { LocateFixed } from 'lucide-react';
import { Page } from '../components/common';
import { AnswerPanel, Block, EmptyBlock, PageHeader, TileIcon } from '../components/blocks';
import { CardArt } from '../components/CardArt';
import { categoryIcon } from '../components/icons';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { OSM_ATTRIBUTION, OSM_COPYRIGHT_URL, useNearbyStores, type NearbyStore } from '../lib/nearby';
import { money100, per100, rankForStore, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { palette } from '../theme/palette';

const dist = (m: number) => (m < 160 ? `${Math.round(m * 3.281 / 10) * 10} ft` : `${(m / 1609.34).toFixed(m < 1609 ? 2 : 1)} mi`);

function StoreRow({ s }: { s: NearbyStore }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const best = useMemo(() => rankForStore(owned, s.merchant ?? { name: s.name, category: s.category, aliases: [], overrides: [] } as never, today, ctx)[0], [owned, s, today, ctx]);
  return (
    <List.Item extra={best && (
      <Link to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`} aria-label={`Use your ${shortName(best.card)} at ${s.name}: ${money100(per100(best))} back for every $100`}>
        <Flex align="center" gap={8}><CardArt card={best.card} size="sm" /><span>{shortName(best.card)}</span><Tag color="success" style={{ margin: 0 }}>{money100(per100(best))}</Tag></Flex>
      </Link>
    )}>
      <List.Item.Meta avatar={<TileIcon icon={categoryIcon(s.category)} />} title={s.name}
        description={<>{dist(s.distanceM)}{s.address ? ` · ${s.address}` : ''}{s.caveat && <><br /><Typography.Text type="warning">{s.caveat}</Typography.Text></>}</>} />
    </List.Item>
  );
}

export default function NearbyPage() {
  const owned = useOwnedCards();
  const { status, stores, error, request, cancel } = useNearbyStores();
  const busy = status === 'locating' || status === 'loading';
  const header = <PageHeader title="Stores near me" what="See the best of your cards for the shops around you. We only look up your location when you tap the button, and we don’t keep it." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first. Then we’ll show the best one for each store near you." /></Page>;
  return (
    <Page narrow>
      {header}
      <AnswerPanel>
        <Typography.Title level={2} className="serif" style={{ fontSize: 22, margin: 0 }}>{status === 'done' ? `${stores.length} stores near you` : 'Find stores near me'}</Typography.Title>
        <Typography.Paragraph type="secondary">Uses your phone’s location once. Shop names come from OpenStreetMap.</Typography.Paragraph>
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
        <Block title="Best card for each store" description="Closest first. Tap one to see why.">
          <List aria-label="Stores near you" dataSource={stores} renderItem={s => <StoreRow key={s.id} s={s} />} />
        </Block>
      ) : <EmptyBlock title="No stores found nearby">Try again somewhere else, or <Link to="/which-card">pick a store by name</Link>.</EmptyBlock>)}
      <Typography.Text type="secondary">Map data <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">{OSM_ATTRIBUTION}</a>, available under the Open Database License.</Typography.Text>
    </Page>
  );
}
