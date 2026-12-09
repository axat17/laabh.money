// Stores near me: one tap asks for location, looks up nearby shops on OpenStreetMap, and shows the best of your cards for each.
// Nothing is requested (no location, no network) until the button is tapped. Results are not stored.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Skeleton } from 'antd';
import { LocateFixed, MapPin } from 'lucide-react';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { OSM_ATTRIBUTION, OSM_COPYRIGHT_URL, useNearbyStores, type NearbyStore } from '../lib/nearby';
import { money100, per100, rankForStore, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { CardArt } from '../ui/CardArt';
import { categoryIcon, IconTile } from '../ui/icons';
import { EmptyState } from '../kit/EmptyState';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';

const dist = (m: number) => (m < 160 ? `${Math.round(m * 3.281 / 10) * 10} ft` : `${(m / 1609.34).toFixed(m < 1609 ? 2 : 1)} mi`);

function StoreRow({ s }: { s: NearbyStore }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const best = useMemo(() => rankForStore(owned, s.merchant ?? { name: s.name, category: s.category, aliases: [], overrides: [] } as never, today, ctx)[0], [owned, s, today, ctx]);
  const ci = categoryIcon(s.category);
  return (
    <li className="nb-row">
      <IconTile icon={ci.icon} tint={ci.tint} size={40} />
      <div className="grow">
        <p className="nb-name">{s.name}</p>
        <p className="pp-small pp-muted">{dist(s.distanceM)}{s.address ? ` · ${s.address}` : ''}</p>
        {s.caveat && <p className="pp-small nb-caveat">{s.caveat}</p>}
      </div>
      {best && (
        <Link to={`/which-card/store/${encodeURIComponent(s.merchant?.name ?? s.name)}`} className="nb-best" aria-label={`Use your ${shortName(best.card)} at ${s.name}: ${money100(per100(best))} back for every $100`}>
          <span className="nb-art"><CardArt card={best.card} size="sm" /></span>
          <span><span className="nb-use">{shortName(best.card)}</span><span className="amt-pill">{money100(per100(best))}</span></span>
        </Link>
      )}
    </li>
  );
}

export default function NearbyPage() {
  const owned = useOwnedCards();
  const { status, stores, error, request, cancel } = useNearbyStores();
  const busy = status === 'locating' || status === 'loading';
  const header = <PageHeader title="Stores near me" what="See the best of your cards for the shops around you. We only look up your location when you tap the button, and we don’t keep it." />;
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add your cards first. Then we’ll show the best one for each store near you." /></div>;
  return (
    <div className="page page-narrow nb-page">
      {header}
      <Panel tone="velvet" padding="lg" className="nb-hero">
        <div className="nb-hero-row">
          <span className="nb-pin" aria-hidden="true"><MapPin size={28} strokeWidth={1.5} /></span>
          <div className="grow">
            <p className="nb-hero-title">{status === 'done' ? `${stores.length} stores near you` : 'Find stores near me'}</p>
            <p className="pp-what">Uses your phone’s location once. Shop names come from OpenStreetMap.</p>
          </div>
        </div>
        <div className="nb-actions">
          <Button type="primary" size="large" icon={<LocateFixed size={18} aria-hidden="true" />} loading={busy} onClick={() => request()}>
            {status === 'done' ? 'Look again' : busy ? (status === 'locating' ? 'Finding you…' : 'Looking up stores…') : 'Find stores near me'}
          </Button>
          {busy && <Button size="large" onClick={cancel}>Stop</Button>}
        </div>
      </Panel>
      {error && <Alert type="warning" showIcon role="alert" title={error} action={<Link to="/which-card">Pick a store by name</Link>} />}
      {busy && <Panel><Skeleton active avatar paragraph={{ rows: 3 }} /></Panel>}
      {status === 'done' && (stores.length ? (
        <Panel padding="md" title="Best card for each store" description="Closest first. Tap one to see why.">
          <ul className="nb-list" aria-label="Stores near you">{stores.map(s => <StoreRow key={s.id} s={s} />)}</ul>
        </Panel>
      ) : <Panel><EmptyState art="search" compact title="No stores found nearby">Try again somewhere else, or <Link to="/which-card">pick a store by name</Link>.</EmptyState></Panel>)}
      <p className="pp-small pp-muted nb-attrib">Map data <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">{OSM_ATTRIBUTION}</a>, available under the Open Database License.</p>
    </div>
  );
}
