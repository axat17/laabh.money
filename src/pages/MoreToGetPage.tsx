import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Copy, Gift, Moon, TrendingUp, Layers } from 'lucide-react';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { moreToGet, type Suggestion } from '../lib/v5/moreToGet';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';
import { EmptyState } from '../kit/EmptyState';
import { IconTile } from '../ui/icons';

function List({ items, empty }: { items: Suggestion[]; empty: string }) {
  if (!items.length) return <p className="pp-muted v5-none">{empty}</p>;
  return (
    <ul className="ui-list v5-sugg">
      {items.map(s => (
        <li key={s.id} className="ui-row"><Link to={s.to} className="v5-sugg-link">
          <span className="ui-row-main"><span className="ui-row-title">{s.title}</span><span className="ui-row-sub">{s.body}</span></span>
          <ChevronRight size={18} aria-hidden="true" className="pp-navrow-chev" />
        </Link></li>
      ))}
    </ul>
  );
}

export default function MoreToGetPage() {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const { wallet } = useWallet();
  const { spend, isDefault } = useSpend();
  const r = useMemo(() => moreToGet({ owned, wallet, spend, today, ctx, creditPct: wallet.settings.creditUsagePct }), [owned, wallet, spend, today, ctx]);
  const header = <PageHeader title="More you can get" what="Easy ways to get more from the cards you already have." />;
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add a card to see this. We’ll show what else it can give you." /></div>;
  const unusedTotal = r.unused.reduce((s, x) => s + x.valueUsd, 0);
  return (
    <div className="page v5-page">
      {header}
      {isDefault && <p className="pp-small pp-muted">Spending tips use a typical family’s spending until you tell us yours in <Link to="/planner">Find my best card combo</Link>.</p>}
      {r.all.length === 0 && <Panel padding="lg"><EmptyState art="done" compact title="You’re getting a lot from your cards" role="status">We don’t see anything to add right now. Nice!</EmptyState></Panel>}
      <Panel title="Free money you haven’t used yet" description={r.unused.length ? `Worth up to ${usd(unusedTotal)} a year in all.` : undefined} titleAs="h2" className="v5-sec" extra={<IconTile icon={Gift} tint="green" size={32} />}>
        <List items={r.unused.slice(0, 8)} empty="You’ve used every kind of free money your cards give. Great job!" />
        {r.unused.length > 8 && <p className="pp-small pp-muted">And {r.unused.length - 8} more on <Link to="/free-money">Free money</Link>.</p>}
      </Panel>
      <Panel title="A better card for the job" description="Where another card of yours pays more than the one you’d normally use." className="v5-sec" extra={<IconTile icon={TrendingUp} tint="amber" size={32} />}>
        <List items={r.better.slice(0, 6)} empty={owned.length > 1 ? 'You’re already using the right card for what you spend on.' : 'Add a second card and we’ll show where it could help.'} />
      </Panel>
      <Panel title="Cards that are resting" description="Cards that aren’t the best pick for anything right now." className="v5-sec" extra={<IconTile icon={Moon} tint="violet" size={32} />}>
        <List items={r.sleeping} empty="Every card of yours is the best pick for something. Nice!" />
      </Panel>
      <Panel title="Two cards, same thing" description="Free money or bonus rates that more than one of your cards give." className="v5-sec" extra={<IconTile icon={Layers} tint="sky" size={32} />}>
        <List items={r.overlap} empty="No overlap. Each card does its own job." />
      </Panel>
      <p className="pp-small pp-muted"><Copy size={14} aria-hidden="true" /> These tips come from your cards and your spending, on your device. <Link to="/worth-it">Is my card worth it?</Link></p>
    </div>
  );
}
