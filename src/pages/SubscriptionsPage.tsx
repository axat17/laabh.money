import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Flex, InputNumber, Typography } from 'antd';
import { Check, Plus, X } from 'lucide-react';
import { Chip, Page } from '../components/common';
import { AnswerPanel, Block, EmptyBlock, PageHeader } from '../components/blocks';
import { CardArt } from '../components/CardArt';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { usd } from '../lib/format';
import { howOften, moneyTitle, money100, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { matchSubscriptions } from '../lib/v5/subscriptions';
import { SubscriptionsFile, type Subscription } from '../lib/v5/subscriptionsSchema';
import { palette } from '../theme/palette';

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
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add a card to see this. Then we’ll match it to your subscriptions." /></Page>;
  const t = res.totals;
  const copper = palette.dark.copper;
  return (
    <Page narrow>
      {header}
      <Block title="What do you pay for?" description="Tap the ones you have. Prices are typical; you can change them below.">
        {!list ? <Typography.Text type="secondary" role="status">Loading the list…</Typography.Text> : (
          <Flex vertical gap={12}>
            {GROUPS.map(g => {
              const items = list.filter(s => s.group === g);
              return items.length ? (
                <div key={g} role="group" aria-label={g}>
                  <Typography.Text strong>{g}</Typography.Text>
                  <Flex wrap gap={8} style={{ marginTop: 6 }}>
                    {items.map(s => { const on = !!wallet.subscriptions[s.id]; return (
                      <Chip key={s.id} on={on} icon={on ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                        onClick={() => actions.setSubscription(s.id, on ? null : s.monthlyUsd)}>{s.name}</Chip>
                    ); })}
                  </Flex>
                </div>
              ) : null;
            })}
          </Flex>
        )}
      </Block>
      {chosen.length === 0 ? (
        <EmptyBlock title="Pick a subscription to start" role="status">We’ll check your cards for free money that pays for it.</EmptyBlock>
      ) : <>
        <AnswerPanel label="Covered by your cards">
          <Typography.Text strong style={{ color: copper }}>Covered by your cards</Typography.Text>
          <Typography.Title level={2} className="serif" data-testid="subs-covered" style={{ fontSize: 22, margin: '4px 0' }}>{t.coveredYear > 0 ? <>Your card free money pays about <span style={{ color: copper }}>{d2(Math.round(t.coveredMonth * 100) / 100)}</span> a month ({d2(Math.round(t.coveredYear))} a year)</> : 'None of your card free money pays for these. Use the best card for each one below.'}</Typography.Title>
          <Typography.Text type="secondary">You pay about {d2(Math.round(t.monthlyUsd * 100) / 100)} a month in all{t.coveredYear > 0 ? `, so about ${d2(Math.round(t.youPayMonth * 100) / 100)} comes out of your own pocket` : ''}.</Typography.Text>
        </AnswerPanel>
        <Flex vertical gap={16} role="list" aria-label="Your subscriptions">
          {res.rows.map(r => (
            <div key={r.sub.id} role="listitem"><Card size="small" data-testid={`sub-${r.sub.id}`}>
              <Flex justify="space-between" align="center" gap={8} wrap>
                <Typography.Title level={3} style={{ margin: 0 }}>{r.sub.name}</Typography.Title>
                <Flex align="center" gap={8}>
                  <InputNumber prefix="$" min={0} max={999} step={1} precision={2} value={r.monthlyUsd} aria-label={`Price per month for ${r.sub.name}`}
                    onChange={v => actions.setSubscription(r.sub.id, typeof v === 'number' ? v : 0)} /> <span>a month</span>
                  <Button type="text" aria-label={`Remove ${r.sub.name}`} icon={<X size={16} aria-hidden="true" />} onClick={() => actions.setSubscription(r.sub.id, null)} />
                </Flex>
              </Flex>
              <Flex vertical gap={8} style={{ marginTop: 8 }}>
                {r.matches.filter(m => m.kind === 'covers').map(m => (
                  <Alert key={m.card.id + m.benefit.id} type="success" icon={<CardArt card={m.card} size="sm" />} showIcon title={<><strong>Your {shortName(m.card)} can pay for this.</strong> It has {moneyTitle(m.benefit)} ({howOften(m.benefit.period)}). {m.note} {m.coveredYear > 0 ? `About ${d2(Math.round(m.coveredYear))} a year.` : ''}</>} />
                ))}
                {r.matches.filter(m => m.kind === 'maybe').map(m => (
                  <Alert key={m.card.id + m.benefit.id} type="info" icon={<CardArt card={m.card} size="sm" />} showIcon title={<><strong>It might help:</strong> your {shortName(m.card)} has {moneyTitle(m.benefit)}. {m.note ?? 'Check that it counts for this.'}</>} />
                ))}
                {!r.fullyCovered && r.payWith && <Typography.Text>{r.coveredYear > 0 ? 'For the rest, pay' : 'Pay'} with your <Link to={`/card/${r.payWith.card.id}`}>{shortName(r.payWith.card)}</Link>: you get about {money100(r.payWith.per100)} back for every $100.</Typography.Text>}
              </Flex>
            </Card></div>
          ))}
        </Flex>
      </>}
      <Typography.Text type="secondary">Prices are what these usually cost in the US. We only say a card pays for something when the card’s list of free money says so.</Typography.Text>
    </Page>
  );
}
