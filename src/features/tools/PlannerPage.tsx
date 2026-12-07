import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, Gift, Receipt } from 'lucide-react';
import { NoCardsYet } from '../../components/ui';
import { CATEGORY_TILES, shortName, tileFor } from '../../lib/plain';
import { PRESETS, planSpend } from '../../lib/tools/planner';
import { matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { ButtonLink } from '../../ui/Button';
import { CardArt } from '../../ui/CardArt';
import { FilterChip } from '../../ui/Chip';
import { Disclosure } from '../../ui/Disclosure';
import { categoryIcon, IconTile } from '../../ui/icons';
import { PageHeader } from '../../ui/PageHeader';
import { Surface } from '../../ui/Surface';
import { dollars, PRESET_ICON, Stepper, ToolResult, useToolCtx } from './shared';

const ROWS = [...CATEGORY_TILES.filter(t => t.id !== 'other'), tileFor('entertainment')!, CATEGORY_TILES.find(t => t.id === 'other')!];
export const USE_CHOICES = [[100, 'All of it'], [70, 'Most of it'], [50, 'About half'], [0, 'None']] as const;

export default function PlannerPage() {
  const { wallet, actions, ctx, owned, pct } = useToolCtx();
  const today = useToday();
  const { spend, isDefault } = spendOrDefault(wallet.spendProfile);
  const preset = matchingPreset(spend);
  const plan = planSpend(owned, spend, today, ctx, pct);
  const set = (id: string, v: number) => actions.setSpend({ ...spend, [id]: v });
  const total = Object.values(spend).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  const presetName = PRESETS.find(p => p.id === preset)?.label;
  const header = <PageHeader title="Find my best card combo" what="Tell us roughly what you spend each month. We’ll show which of your cards to use for each thing, and how much you get back." />;
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add your cards first. Then we’ll show what they can earn you." /></div>;
  return (
    <div className="page">
      {header}
      <ToolResult aria-live="polite" aria-labelledby="plan-big">
        <p className="eyebrow">{presetName ? <>Based on {presetName} spending</> : <>Based on your spending</>} · about {dollars(total)} a month</p>
        <p id="plan-big" className="tool-big">With your cards you’d get about <span className="hero-amt" data-testid="plan-gross">{dollars(plan.gross)}</span> back a year.</p>
        {isDefault && <p className="muted tool-sub">Change the numbers below to match yours.</p>}
      </ToolResult>

      <div className="split">
        <Surface title="Which card to use for each thing" description="Tap a card to see all it gives you.">
          <ul className="ui-list">
            {plan.rows.map(r => {
              const t = tileFor(r.category); const ci = categoryIcon(r.category);
              return (
                <li key={r.category} className="ui-row">
                  <span className="ui-row-lead"><IconTile icon={ci.icon} tint={ci.tint} size={40} /></span>
                  <span className="ui-row-main"><span className="ui-row-title">{t?.label ?? r.category}: use your <Link to={`/card/${r.card.id}`}>{shortName(r.card)}</Link></span>
                    <span className="ui-row-sub">{dollars(r.monthly)} a month → about <span className="money-text">{dollars(r.annual)}</span> back a year</span></span>
                  <span className="ui-row-trail plan-art"><CardArt card={r.card} size="sm" /></span>
                </li>
              );
            })}
          </ul>
        </Surface>

        <Surface title="What about yearly fees and free money?" description="Some cards cost money each year, but also give you free money. How much of that free money do you really use?">
          <div className="chips" role="group" aria-label="How much free money you use">
            {USE_CHOICES.map(([v, l]) => <FilterChip key={v} selected={pct === v} onClick={() => actions.setSettings({ creditUsagePct: v })}>{l}</FilterChip>)}
          </div>
          <ul className="ui-list tool-sum">
            <li className="ui-row"><span className="ui-row-lead"><IconTile icon={Banknote} tint="green" size={32} /></span><span className="ui-row-main">Money back from shopping</span><strong className="num">{dollars(plan.gross)}</strong></li>
            <li className="ui-row"><span className="ui-row-lead"><IconTile icon={Gift} tint="indigo" size={32} /></span><span className="ui-row-main">Free money you’d use</span><strong className="num">+ {dollars(plan.credits)}</strong></li>
            <li className="ui-row"><span className="ui-row-lead"><IconTile icon={Receipt} tint="slate" size={32} /></span><span className="ui-row-main">Yearly fees</span><strong className="num">− {dollars(plan.fees)}</strong></li>
            <li className="ui-row tool-sum-total"><span className="ui-row-main">All together, each year</span>
              <strong data-testid="plan-net" className={plan.net >= 0 ? 'money-text' : undefined}>{plan.net >= 0 ? `about ${dollars(plan.net)} for you` : `fees cost about ${dollars(-plan.net)} more`}</strong></li>
          </ul>
        </Surface>
      </div>

      <Surface title="What do you spend?" description="Pick the one most like you, then change any number. We save it on this device.">
        <div className="preset-grid" role="group" aria-label="Pick a starting point">
          {PRESETS.map(p => {
            const pi = PRESET_ICON[p.id];
            return (
              <button key={p.id} type="button" className="preset-btn" aria-pressed={preset === p.id} onClick={() => actions.setSpend(p.spend)}>
                {pi && <IconTile icon={pi.icon} tint={pi.tint} size={32} />}<span>{p.label}</span>
              </button>
            );
          })}
        </div>
        <div className="stepper-list">
          {ROWS.map(t => {
            const ci = categoryIcon(t.id);
            return <Stepper key={t.id} name={t.label} label={t.label} icon={<IconTile icon={ci.icon} tint={ci.tint} size={32} />} value={spend[t.id] ?? 0} onChange={v => set(t.id, v)} suffix="per month" />;
          })}
        </div>
      </Surface>

      <Disclosure summary="How we figured this out">
        <p>For each kind of shopping we pick the card that gives you the most back, and count it for a whole year.</p>
        <p>Some bonuses stop after you spend a certain amount, and some change every 3 months. We count those too.</p>
        <p>Points are counted at a careful dollar value. These are guesses — your bank decides the real numbers.</p>
      </Disclosure>

      <div><ButtonLink to="/add-next" size="lg" iconRight={<ArrowRight />}>Which card should I get next?</ButtonLink></div>
    </div>
  );
}
