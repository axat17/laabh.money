import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Button } from 'antd';
import { CalendarClock, ChevronRight, Lightbulb, Sparkles, X } from 'lucide-react';
import { useOwnedCards, useValuationCtx } from '../../components/ui';
import { buildInstances } from '../../lib/benefits';
import { useData } from '../../lib/data';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { todayItems } from '../../lib/v5/today';
import { Panel } from '../../kit/Panel';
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
    <Panel as="section" className="today" title="Today" description="A few things worth a look right now." data-testid="today-panel"
      extra={<Button type="text" className="today-x" icon={<X size={16} aria-hidden="true" />} onClick={() => actions.setSettings({ todayDismissed: today })} aria-label="Not today: hide this until tomorrow">Not today</Button>}>
      <ul className="today-list">
        {items.map(i => { const Icon = ICON[i.kind]; return (
          <li key={i.id} className="today-item" data-testid={`today-${i.kind}`}>
            <span className="today-ic" aria-hidden="true"><Icon size={20} strokeWidth={1.6} /></span>
            <span className="grow"><strong className="today-title">{i.title}</strong><span className="today-body">{i.body}</span></span>
            <Link to={i.to} className="pp-more-link">{i.cta}<ChevronRight size={16} aria-hidden="true" /></Link>
          </li>
        ); })}
      </ul>
    </Panel>
  );
}
