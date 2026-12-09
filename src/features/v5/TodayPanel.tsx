import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Button, List } from '../../components/kit';
import { CalendarClock, Lightbulb, Sparkles } from 'lucide-react';
import { Block, TileIcon } from '../../components/blocks';
import { useOwnedCards, useValuationCtx } from '../../components/walletUi';
import { buildInstances } from '../../lib/benefits';
import { useData } from '../../lib/data';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { todayItems } from '../../lib/v5/today';
import { useSpend } from './shared';

const ICON = { ending: CalendarClock, best: Sparkles, tip: Lightbulb } as const;

/** Home "Today": 1-3 rule-based items. Hidden for the rest of the day once dismissed. */
export function TodayPanel() {
  const { cards } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const { spend } = useSpend();
  const dismissed = wallet.settings.todayDismissed === today;
  const items = useMemo(() => dismissed ? [] : todayItems({ owned, wallet, spend, today, ctx, creditPct: wallet.settings.creditUsagePct, instances: buildInstances(cards, wallet, today) }), [dismissed, owned, wallet, spend, today, ctx, cards]);
  if (dismissed || !items.length) return null;
  return (
    <Block title="Today" description="A few things worth a look right now." data-testid="today-panel"
      extra={<Button type="text" size="small" onClick={() => actions.setSettings({ todayDismissed: today })} aria-label="Not today: hide this until tomorrow">Not today</Button>}>
      <List dataSource={items} renderItem={i => (
        <List.Item data-testid={`today-${i.kind}`} extra={<Link to={i.to}>{i.cta}</Link>}>
          <List.Item.Meta avatar={<TileIcon icon={ICON[i.kind]} />} title={i.title} description={i.body} />
        </List.Item>
      )} />
    </Block>
  );
}
