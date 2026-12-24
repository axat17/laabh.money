import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { List, ListItem, ListText, Text } from '../ui';
import { EmptyState, Page, PageHeader, Section } from '../components/common';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { moreToGet, type Suggestion } from '../lib/v5/moreToGet';

function Group({ title, description, items, empty }: { title: string; description?: string; items: Suggestion[]; empty: string }) {
  return (
    <Section title={title} description={description}>
      {!items.length ? <Text color="secondary">{empty}</Text> : (
        <List>{items.map((s, i) => <ListItem key={i} divider><ListText primary={<RouterLink to={s.to}>{s.title}</RouterLink>} secondary={s.body} bold /></ListItem>)}</List>
      )}
    </Section>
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
      {isDefault && <Text variant="body2" color="secondary">Spending tips use a typical family’s spending until you tell us yours in <RouterLink to="/planner">Find my best card combo</RouterLink>.</Text>}
      {r.all.length === 0 && <EmptyState title="You’re getting a lot from your cards" role="status">We don’t see anything to add right now. Nice!</EmptyState>}
      <Group title="Free money you haven’t used yet" description={r.unused.length ? `Worth up to ${usd(unusedTotal)} a year in all.` : undefined} items={r.unused.slice(0, 8)} empty="You’ve used every kind of free money your cards give. Great job!" />
      {r.unused.length > 8 && <Text variant="body2" color="secondary">And {r.unused.length - 8} more on <RouterLink to="/free-money">Free money</RouterLink>.</Text>}
      <Group title="A better card for the job" description="Where another card of yours pays more than the one you’d normally use." items={r.better.slice(0, 6)} empty={owned.length > 1 ? 'You’re already using the right card for what you spend on.' : 'Add a second card and we’ll show where it could help.'} />
      <Group title="Cards that are resting" description="Cards that aren’t the best pick for anything right now." items={r.sleeping} empty="Every card of yours is the best pick for something. Nice!" />
      <Group title="Two cards, same thing" description="Free money or bonus rates that more than one of your cards give." items={r.overlap} empty="No overlap. Each card does its own job." />
      <Text variant="body2" color="secondary">These tips come from your cards and your spending, on your device. <RouterLink to="/worth-it">Is my card worth it?</RouterLink></Text>
    </Page>
  );
}
