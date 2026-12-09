import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { List, Typography } from '../components/kit';
import { Gift, Layers, Moon, TrendingUp, type LucideIcon } from 'lucide-react';
import { Page } from '../components/common';
import { Block, EmptyBlock, PageHeader, TileIcon } from '../components/blocks';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { moreToGet, type Suggestion } from '../lib/v5/moreToGet';

function Section({ title, description, icon, items, empty }: { title: string; description?: string; icon: LucideIcon; items: Suggestion[]; empty: string }) {
  return (
    <Block title={<><TileIcon icon={icon} size={24} /> {title}</>} description={description}>
      {!items.length ? <Typography.Text type="secondary">{empty}</Typography.Text> : (
        <List dataSource={items} renderItem={s => <List.Item><List.Item.Meta title={<Link to={s.to}>{s.title}</Link>} description={s.body} /></List.Item>} />
      )}
    </Block>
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
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add a card to see this. We’ll show what else it can give you." /></Page>;
  const unusedTotal = r.unused.reduce((s, x) => s + x.valueUsd, 0);
  return (
    <Page narrow>
      {header}
      {isDefault && <Typography.Text type="secondary">Spending tips use a typical family’s spending until you tell us yours in <Link to="/planner">Find my best card combo</Link>.</Typography.Text>}
      {r.all.length === 0 && <EmptyBlock title="You’re getting a lot from your cards" role="status">We don’t see anything to add right now. Nice!</EmptyBlock>}
      <Section title="Free money you haven’t used yet" icon={Gift} description={r.unused.length ? `Worth up to ${usd(unusedTotal)} a year in all.` : undefined} items={r.unused.slice(0, 8)} empty="You’ve used every kind of free money your cards give. Great job!" />
      {r.unused.length > 8 && <Typography.Text type="secondary">And {r.unused.length - 8} more on <Link to="/free-money">Free money</Link>.</Typography.Text>}
      <Section title="A better card for the job" icon={TrendingUp} description="Where another card of yours pays more than the one you’d normally use." items={r.better.slice(0, 6)} empty={owned.length > 1 ? 'You’re already using the right card for what you spend on.' : 'Add a second card and we’ll show where it could help.'} />
      <Section title="Cards that are resting" icon={Moon} description="Cards that aren’t the best pick for anything right now." items={r.sleeping} empty="Every card of yours is the best pick for something. Nice!" />
      <Section title="Two cards, same thing" icon={Layers} description="Free money or bonus rates that more than one of your cards give." items={r.overlap} empty="No overlap. Each card does its own job." />
      <Typography.Text type="secondary">These tips come from your cards and your spending, on your device. <Link to="/worth-it">Is my card worth it?</Link></Typography.Text>
    </Page>
  );
}
