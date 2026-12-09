import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Collapse, Descriptions, Flex, Segmented, Slider, Tag, Typography } from 'antd';
import { Page } from '../components/common';
import { Block, EmptyBlock, PageHeader } from '../components/blocks';
import { CardArt } from '../components/CardArt';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { shortName } from '../lib/plain';
import { totalAnnualSpend, evaluateCard, VERDICT_WORDS, verdictSentence, type WorthIt } from '../lib/v5/worthIt';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { useData } from '../lib/data';

const d = (n: number) => usd(Math.round(n));
/** The 5 sliders. Travel is split into flights and hotels so the planner still understands the saved numbers. */
const SLIDERS = [
  { id: 'groceries', label: 'Groceries', max: 2000, step: 25, def: 600 },
  { id: 'dining', label: 'Restaurants & food delivery', max: 1500, step: 25, def: 250 },
  { id: 'gas', label: 'Gas', max: 600, step: 10, def: 150 },
  { id: 'travel', label: 'Travel (flights & hotels)', max: 2000, step: 25, def: 100 },
  { id: 'other', label: 'Everything else', max: 4000, step: 50, def: 700 },
] as const;
type Vals = Record<(typeof SLIDERS)[number]['id'], number>;
const toProfile = (v: Vals) => ({ groceries: v.groceries, dining: v.dining, gas: v.gas, flights: Math.round(v.travel * 0.6), hotels: Math.round(v.travel * 0.4), other: v.other });
const fromProfile = (p: Record<string, number>): Vals => ({ groceries: p.groceries ?? 0, dining: p.dining ?? 0, gas: p.gas ?? 0, travel: (p.flights ?? 0) + (p.hotels ?? 0), other: p.other ?? 0 });
const SIMPLE = new Set(['groceries', 'dining', 'gas', 'flights', 'hotels', 'other']);

function CardRow({ w, baselinePct, creditPct }: { w: WorthIt; baselinePct: number; creditPct: number }) {
  const be = w.breakEven;
  const v = VERDICT_WORDS[w.verdict];
  const name = shortName(w.card);
  return (
    <Block data-testid={`worth-${w.card.id}`} aria-labelledby={`w-${w.card.id}`}
      title={<Flex align="center" gap={12}><CardArt card={w.card} size="sm" /><span id={`w-${w.card.id}`}><Link to={`/card/${w.card.id}`}>{name}</Link></span></Flex>}
      extra={<Tag color={v.tone === 'yes' ? 'success' : v.tone === 'maybe' ? 'warning' : 'default'}>{v.head}</Tag>}>
      <Flex vertical gap={12}>
        <Typography.Text>{verdictSentence(w)}</Typography.Text>
        <Descriptions column={{ xs: 1, sm: 2 }} size="small" items={[
          { key: 'fee', label: 'Yearly fee', children: <>{w.fee ? d(w.fee) : '$0'}{w.firstYearFree && <Typography.Text type="secondary"> (free this first year)</Typography.Text>}</> },
          { key: 'cr', label: w.creditsBasis === 'used' ? 'Free money you used' : 'Free money you might use', children: d(w.creditsCounted) },
          { key: 'ex', label: `More than a plain ${baselinePct}% card`, children: `${w.extraRewards >= 0 ? '+' : '-'}${d(w.extraRewards)}` },
          { key: 'net', label: 'You get', children: <strong data-testid="worth-net">{w.net >= 0 ? `${d(w.net)} more than you pay` : `${d(w.net)} less than a plain card`}</strong> },
        ]} />
        <Typography.Text data-testid="worth-breakeven">
          {be.kind === 'covered' ? 'The free money alone pays for the yearly fee.'
            : be.kind === 'never' ? 'On the spending we looked at, this card doesn’t pay back more than a plain card, so spending more won’t cover the fee.'
            : <>To cover the fee you’d put about <strong>{d(be.usd)}</strong> a year on this card (you spend about {d(w.totalSpend)} a year in all).</>}
        </Typography.Text>
        <Collapse ghost items={[{
          key: 'how', label: 'How we figured this out',
          children: (
            <ul style={{ margin: 0, paddingInlineStart: 18 }}>
              <li>We pretend all the spending on this page goes on this card: about {d(w.totalSpend)} a year. That gives about {d(w.rewards)} back.</li>
              <li>A plain card with no yearly fee that gives {baselinePct}% back on everything would give about {d(w.baseline)}. We take that away, so you only see what this card adds.</li>
              <li>Free money: {w.creditsUsed > 0 ? `you ticked off ${d(w.creditsUsed)} this year. ` : 'you haven’t ticked any off yet. '}We guess you’ll use about {creditPct}% of {d(w.creditsPossible / (creditPct / 100 || 1))} a year, which is {d(w.creditsPossible)}. We count the bigger of the two.</li>
              <li>{w.card.firstYearAnnualFeeWaived ? 'The first year’s fee is waived on this card, so we use the regular yearly fee of ' + d(w.fee) + ' for the long run.' : `Yearly fee: ${d(w.fee)}.`}</li>
              <li>Points are turned into dollars with the value we show on the card page. Bonus rates that only work in a bank’s travel website are not counted. Welcome bonuses are not counted.</li>
            </ul>
          ),
        }]} />
      </Flex>
    </Block>
  );
}

export default function WorthItPage() {
  const { cards } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const { wallet, actions } = useWallet();
  const { spend, isDefault } = useSpend();
  const simple = isDefault || Object.keys(wallet.spendProfile).every(k => SIMPLE.has(k));
  const [draft, setDraft] = useState<Vals | null>(null);
  const vals: Vals = draft ?? (isDefault ? Object.fromEntries(SLIDERS.map(s => [s.id, s.def])) as Vals : fromProfile(spend));
  const profile = isDefault && !draft ? toProfile(vals) : spend;
  const set = (id: keyof Vals, v: number) => { const n = { ...vals, [id]: v }; setDraft(n); actions.setSpend(toProfile(n)); };
  const baselinePct = wallet.settings.baselinePct;
  const creditPct = wallet.settings.creditUsagePct;
  const rows = useMemo(() => owned.map(c => evaluateCard(c, { spend: profile, today, ctx, creditPct, baselinePct, wallet, allCards: cards })), [owned, profile, today, ctx, creditPct, baselinePct, wallet, cards]);
  const header = <PageHeader title="Is my card worth it?" what="See if each card gives you back more than its yearly fee." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add a card to see this. We’ll check if it’s worth its yearly fee." /></Page>;
  const monthly = Math.round(totalAnnualSpend(profile) / 12);
  return (
    <Page narrow>
      {header}
      <Block title="What do you spend?" description={isDefault && !draft ? 'We started with a typical amount each month. Slide to match yours.' : `About ${usd(monthly)} a month. Slide to change it.`}>
        <Flex vertical gap={8}>
          {simple ? SLIDERS.map(s => (
            <div key={s.id}>
              <Flex justify="space-between"><Typography.Text id={`sl-${s.id}`}>{s.label}</Typography.Text><Typography.Text strong>{usd(vals[s.id])} a month</Typography.Text></Flex>
              <Slider min={0} max={s.max} step={s.step} value={vals[s.id]} onChange={v => set(s.id, v)} ariaLabelForHandle={`${s.label}, dollars a month`} tooltip={{ formatter: v => usd(v ?? 0) }} />
            </div>
          )) : <p>We’re using the spending you entered in <Link to="/planner">Find my best card combo</Link>: about {usd(monthly)} a month.</p>}
          <Flex vertical gap={4}>
            <Typography.Text id="bl-label">Compare with a plain card with no yearly fee that gives back</Typography.Text>
            <Segmented aria-labelledby="bl-label" value={baselinePct} onChange={v => actions.setSettings({ baselinePct: v as 2 | 1.5 })} options={[{ value: 2, label: '2%' }, { value: 1.5, label: '1.5%' }]} style={{ alignSelf: 'flex-start' }} />
          </Flex>
        </Flex>
      </Block>
      {rows.map(w => <CardRow key={w.card.id} w={w} baselinePct={baselinePct} creditPct={creditPct} />)}
      {rows.every(r => r.fee === 0) && <EmptyBlock title="None of your cards has a yearly fee">That means there’s nothing to pay back. Keep them all.</EmptyBlock>}
      <Typography.Text type="secondary">These are estimates from the numbers above, not advice. Check with your bank before you close a card.</Typography.Text>
    </Page>
  );
}
