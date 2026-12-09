import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Collapse, Segmented, Slider, Tag } from 'antd';
import { CircleHelp, Scale, ThumbsUp } from 'lucide-react';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { shortName } from '../lib/plain';
import { totalAnnualSpend, evaluateCard, VERDICT_WORDS, verdictSentence, type WorthIt } from '../lib/v5/worthIt';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { useData } from '../lib/data';
import { CardArt } from '../ui/CardArt';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';
import { EmptyState } from '../kit/EmptyState';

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

function Verdict({ w }: { w: WorthIt }) {
  const v = VERDICT_WORDS[w.verdict];
  const Icon = v.tone === 'yes' ? ThumbsUp : v.tone === 'maybe' ? Scale : CircleHelp;
  return <span className={`v5-verdict tone-${v.tone}`}><Icon size={16} aria-hidden="true" />{v.head}</span>;
}

function CardRow({ w, baselinePct, creditPct }: { w: WorthIt; baselinePct: number; creditPct: number }) {
  const be = w.breakEven;
  const name = shortName(w.card);
  return (
    <Panel as="article" className="v5-worth" aria-labelledby={`w-${w.card.id}`} data-testid={`worth-${w.card.id}`}>
      <div className="v5-worth-head">
        <span className="v5-worth-art"><CardArt card={w.card} size="sm" /></span>
        <div className="grow">
          <h2 id={`w-${w.card.id}`} className="v5-worth-name"><Link to={`/card/${w.card.id}`}>{name}</Link></h2>
          <p className="v5-worth-line"><Verdict w={w} /> <span>{verdictSentence(w)}</span></p>
        </div>
      </div>
      <dl className="v5-worth-grid">
        <div><dt>Yearly fee</dt><dd className="num">{w.fee ? d(w.fee) : '$0'}{w.firstYearFree && <span className="pp-small pp-muted"> (free this first year)</span>}</dd></div>
        <div><dt>{w.creditsBasis === 'used' ? 'Free money you used' : 'Free money you might use'}</dt><dd className="num">{d(w.creditsCounted)}</dd></div>
        <div><dt>More than a plain {baselinePct}% card</dt><dd className="num">{w.extraRewards >= 0 ? '+' : '-'}{d(w.extraRewards)}</dd></div>
        <div className="is-net"><dt>You get</dt><dd className="num" data-testid="worth-net">{w.net >= 0 ? `${d(w.net)} more than you pay` : `${d(w.net)} less than a plain card`}</dd></div>
      </dl>
      <p className="v5-breakeven" data-testid="worth-breakeven">
        {be.kind === 'covered' ? 'The free money alone pays for the yearly fee.'
          : be.kind === 'never' ? 'On the spending we looked at, this card doesn’t pay back more than a plain card, so spending more won’t cover the fee.'
          : <>To cover the fee you’d put about <strong className="num">{d(be.usd)}</strong> a year on this card (you spend about {d(w.totalSpend)} a year in all).</>}
      </p>
      <Collapse className="v5-how" bordered={false} expandIconPlacement="end" items={[{
        key: 'how', label: 'How we figured this out',
        children: (
          <ul className="v5-assume">
            <li>We pretend all the spending on this page goes on this card: about {d(w.totalSpend)} a year. That gives about {d(w.rewards)} back.</li>
            <li>A plain card with no yearly fee that gives {baselinePct}% back on everything would give about {d(w.baseline)}. We take that away, so you only see what this card adds.</li>
            <li>Free money: {w.creditsUsed > 0 ? `you ticked off ${d(w.creditsUsed)} this year. ` : 'you haven’t ticked any off yet. '}We guess you’ll use about {creditPct}% of {d(w.creditsPossible / (creditPct / 100 || 1))} a year, which is {d(w.creditsPossible)}. We count the bigger of the two.</li>
            <li>{w.card.firstYearAnnualFeeWaived ? 'The first year’s fee is waived on this card, so we use the regular yearly fee of ' + d(w.fee) + ' for the long run.' : `Yearly fee: ${d(w.fee)}.`}</li>
            <li>Points are turned into dollars with the value we show on the card page. Bonus rates that only work in a bank’s travel website are not counted. Welcome bonuses are not counted.</li>
          </ul>
        ),
      }]} />
    </Panel>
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
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add a card to see this. We’ll check if it’s worth its yearly fee." /></div>;
  const monthly = Math.round(totalAnnualSpend(profile) / 12);
  return (
    <div className="page v5-page">
      {header}
      <Panel title="What do you spend?" description={isDefault && !draft ? 'We started with a typical amount each month. Slide to match yours.' : `About ${usd(monthly)} a month. Slide to change it.`}>
        {simple ? (
          <div className="v5-sliders">
            {SLIDERS.map(s => (
              <div key={s.id} className="v5-slider">
                <label id={`sl-${s.id}`} className="v5-slider-label">{s.label}<span className="num">{usd(vals[s.id])} a month</span></label>
                <Slider min={0} max={s.max} step={s.step} value={vals[s.id]} onChange={v => set(s.id, v)} ariaLabelForHandle={`${s.label}, dollars a month`} tooltip={{ formatter: v => usd(v ?? 0) }} />
              </div>
            ))}
          </div>
        ) : <p>We’re using the spending you entered in <Link to="/planner">Find my best card combo</Link>: about {usd(monthly)} a month.</p>}
        <div className="v5-baseline">
          <span id="bl-label" className="pp-field-label">Compare with a plain card with no yearly fee that gives back</span>
          <Segmented aria-labelledby="bl-label" value={baselinePct} onChange={v => actions.setSettings({ baselinePct: v as 2 | 1.5 })} options={[{ value: 2, label: '2%' }, { value: 1.5, label: '1.5%' }]} />
        </div>
      </Panel>
      <div className="v5-list">{rows.map(w => <CardRow key={w.card.id} w={w} baselinePct={baselinePct} creditPct={creditPct} />)}</div>
      {rows.every(r => r.fee === 0) && <Panel padding="lg"><EmptyState art="done" compact title="None of your cards has a yearly fee">That means there’s nothing to pay back. Keep them all.</EmptyState></Panel>}
      <p className="pp-small pp-muted">These are estimates from the numbers above, not advice. Check with your bank before you close a card.</p>
    </div>
  );
}
