import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, InputNumber } from 'antd';
import { Check, Plus, X } from 'lucide-react';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { usd } from '../lib/format';
import { howOften, moneyTitle, money100, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { matchSubscriptions } from '../lib/v5/subscriptions';
import { SubscriptionsFile, type Subscription } from '../lib/v5/subscriptionsSchema';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';
import { EmptyState } from '../kit/EmptyState';
import { CardArt } from '../ui/CardArt';

const GROUPS: Subscription['group'][] = ['Streaming', 'Music & audio', 'Delivery & rides', 'News', 'Shopping', 'Fitness & travel'];
const d2 = (n: number) => usd(n, n % 1 ? 2 : 0);

export default function SubscriptionsPage() {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const { wallet, actions } = useWallet();
  const [list, setList] = useState<Subscription[] | null>(null);
  useEffect(() => { import('../data/subscriptions.json').then(m => setList(SubscriptionsFile.parse(m.default))); }, []);
  const chosen = useMemo(() => (list ?? []).filter(s => wallet.subscriptions[s.id]).map(sub => ({ sub, monthlyUsd: wallet.subscriptions[sub.id].monthlyUsd })), [list, wallet.subscriptions]);
  const res = useMemo(() => matchSubscriptions(chosen, owned, today, ctx), [chosen, owned, today, ctx]);
  const header = <PageHeader title="Subscriptions" what="Pick the things you pay for every month. We’ll show which card pays for them, or which card to use." />;
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add a card to see this. Then we’ll match it to your subscriptions." /></div>;
  const t = res.totals;
  return (
    <div className="page v5-page">
      {header}
      <Panel title="What do you pay for?" description="Tap the ones you have. Prices are typical; you can change them below.">
        {!list ? <p className="pp-muted" role="status">Loading the list…</p> : GROUPS.map(g => {
          const items = list.filter(s => s.group === g);
          return items.length ? (
            <div key={g} className="v5-subgroup" role="group" aria-label={g}>
              <p className="pp-group-label">{g}</p>
              <div className="pp-chips v5-subchips">
                {items.map(s => { const on = !!wallet.subscriptions[s.id]; return (
                  <Button key={s.id} className="pp-chipbtn" aria-pressed={on} icon={on ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                    onClick={() => actions.setSubscription(s.id, on ? null : s.monthlyUsd)}>{s.name}</Button>
                ); })}
              </div>
            </div>
          ) : null;
        })}
      </Panel>
      {chosen.length === 0 ? (
        <Panel padding="lg"><EmptyState art="search" compact title="Pick a subscription to start" role="status">We’ll check your cards for free money that pays for it.</EmptyState></Panel>
      ) : <>
        <Panel tone="velvet" padding="lg" className="v5-sub-hero" aria-label="Covered by your cards">
          <p className="pp-eyebrow is-gold">Covered by your cards</p>
          <p className="v5-big" data-testid="subs-covered">{t.coveredYear > 0 ? <>Your card free money pays about <span className="hero-amt num">{d2(Math.round(t.coveredMonth * 100) / 100)}</span> a month ({d2(Math.round(t.coveredYear))} a year)</> : 'None of your card free money pays for these. Use the best card for each one below.'}</p>
          <p className="v5-hero-sub">You pay about {d2(Math.round(t.monthlyUsd * 100) / 100)} a month in all{t.coveredYear > 0 ? `, so about ${d2(Math.round(t.youPayMonth * 100) / 100)} comes out of your own pocket` : ''}.</p>
        </Panel>
        <ul className="v5-sublist" aria-label="Your subscriptions">
          {res.rows.map(r => (
            <li key={r.sub.id}><Panel as="article" className="v5-subrow" aria-labelledby={`s-${r.sub.id}`}>
              <div className="v5-subhead">
                <h2 id={`s-${r.sub.id}`} className="v5-subname">{r.sub.name}</h2>
                <label className="v5-price"><span className="sr-only">Price per month for {r.sub.name}</span>
                  <InputNumber prefix="$" min={0} max={999} step={1} precision={2} value={r.monthlyUsd} aria-label={`Price per month for ${r.sub.name}`}
                    onChange={v => actions.setSubscription(r.sub.id, typeof v === 'number' ? v : 0)} /> a month</label>
                <Button type="text" shape="circle" aria-label={`Remove ${r.sub.name}`} icon={<X size={18} aria-hidden="true" />} onClick={() => actions.setSubscription(r.sub.id, null)} />
              </div>
              {r.matches.filter(m => m.kind === 'covers').map(m => (
                <p key={m.card.id + m.benefit.id} className="v5-match is-covers"><CardArt card={m.card} size="sm" /><span><strong>Your {shortName(m.card)} can pay for this.</strong> It has {moneyTitle(m.benefit)} ({howOften(m.benefit.period)}). {m.note} {m.coveredYear > 0 ? `About ${d2(Math.round(m.coveredYear))} a year.` : ''}</span></p>
              ))}
              {r.matches.filter(m => m.kind === 'maybe').map(m => (
                <p key={m.card.id + m.benefit.id} className="v5-match"><CardArt card={m.card} size="sm" /><span><strong>It might help:</strong> your {shortName(m.card)} has {moneyTitle(m.benefit)}. {m.note ?? 'Check that it counts for this.'}</span></p>
              ))}
              {!r.fullyCovered && r.payWith && <p className="v5-pay">{r.coveredYear > 0 ? 'For the rest, pay' : 'Pay'} with your <Link to={`/card/${r.payWith.card.id}`}>{shortName(r.payWith.card)}</Link>: you get about {money100(r.payWith.per100)} back for every $100.</p>}
            </Panel></li>
          ))}
        </ul>
      </>}
      <p className="pp-small pp-muted">Prices are what these usually cost in the US. We only say a card pays for something when the card’s list of free money says so.</p>
    </div>
  );
}
