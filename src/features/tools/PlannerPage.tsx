import { Link } from 'react-router-dom';
import { CardArt } from '../../components/CardArt';
import { NoCardsYet, PageIntro } from '../../components/ui';
import { shortName, tileFor } from '../../lib/plain';
import { PRESETS, planSpend } from '../../lib/tools/planner';
import { matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { CATEGORY_TILES } from '../../lib/plain';
import { dollars, Stepper, useToolCtx } from './shared';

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
  return (
    <div className="stack">
      <PageIntro emoji="🧮" title="Find my best card combo" what="Tell us roughly what you spend each month. We’ll show which of your cards to use for each thing, and how much you get back." />
      {!owned.length ? <NoCardsYet why="Add your cards first. Then we’ll show what they can earn you." /> : <>
        <section className="panel stack tool-result" aria-live="polite" aria-labelledby="plan-big">
          <p id="plan-big" className="tool-big">With your cards you’d get about <span className="money" data-testid="plan-gross">{dollars(plan.gross)}</span> back a year.</p>
          <p className="muted" style={{ margin: 0 }}>
            {presetName ? <>Based on <strong>{presetName}</strong> spending</> : <>Based on your spending</>} — about {dollars(total)} a month.
            {isDefault && ' Change the numbers below to match yours.'}
          </p>
        </section>

        <section className="stack-sm" aria-labelledby="which-h">
          <h2 id="which-h">Which card to use for each thing</h2>
          <ul className="row-list">
            {plan.rows.map(r => {
              const t = tileFor(r.category);
              return (
                <li key={r.category}>
                  <span className="tool-emoji" aria-hidden="true">{t?.emoji ?? '🧺'}</span>
                  <span className="grow"><strong>{t?.label ?? r.category}:</strong> use your <Link to={`/card/${r.card.id}`}>{shortName(r.card)}</Link>
                    <span className="small muted" style={{ display: 'block' }}>{dollars(r.monthly)} a month → about <span className="money">{dollars(r.annual)}</span> back a year</span></span>
                  <CardArt card={r.card} small />
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel stack" aria-labelledby="spend-h">
          <h2 id="spend-h">What do you spend?</h2>
          <p className="muted" style={{ margin: 0 }}>Pick the one most like you, then change any number. We save it on this device.</p>
          <div className="preset-grid" role="group" aria-label="Pick a starting point">
            {PRESETS.map(p => (
              <button key={p.id} type="button" className="btn secondary preset-btn" aria-pressed={preset === p.id} onClick={() => actions.setSpend(p.spend)}>
                <span aria-hidden="true">{p.emoji}</span> {p.label}
              </button>
            ))}
          </div>
          <div className="stepper-list">
            {ROWS.map(t => (
              <Stepper key={t.id} name={t.label} label={<><span aria-hidden="true">{t.emoji} </span>{t.label}</>} value={spend[t.id] ?? 0} onChange={v => set(t.id, v)} suffix="per month" />
            ))}
          </div>
        </section>

        <section className="panel stack" aria-labelledby="fees-h">
          <h2 id="fees-h">What about yearly fees and free money?</h2>
          <p style={{ margin: 0 }}>Some cards cost money each year, but also give you free money (like $10 for Uber every month). How much of that free money do you really use?</p>
          <div className="chips" role="group" aria-label="How much free money you use">
            {USE_CHOICES.map(([v, l]) => <button key={v} type="button" className="chip" aria-pressed={pct === v} onClick={() => actions.setSettings({ creditUsagePct: v })}>{l}</button>)}
          </div>
          <ul className="row-list tool-sum">
            <li><span className="grow">💵 Money back from shopping</span><strong>{dollars(plan.gross)}</strong></li>
            <li><span className="grow">🎁 Free money you’d use</span><strong>+ {dollars(plan.credits)}</strong></li>
            <li><span className="grow">🧾 Yearly fees</span><strong>− {dollars(plan.fees)}</strong></li>
            <li className="tool-sum-total"><span className="grow">All together, each year</span>
              <strong data-testid="plan-net">{plan.net >= 0 ? `about ${dollars(plan.net)} for you` : `fees cost about ${dollars(-plan.net)} more`}</strong></li>
          </ul>
        </section>

        <details className="more-info"><summary>How we figured this out</summary><div className="more-body stack-sm">
          <p>For each kind of shopping we pick the card that gives you the most back, and count it for a whole year.</p>
          <p>Some bonuses stop after you spend a certain amount, and some change every 3 months. We count those too.</p>
          <p style={{ margin: 0 }}>Points are counted at a careful dollar value. These are guesses — your bank decides the real numbers.</p>
        </div></details>

        <div><Link className="btn big" to="/add-next">➕ Which card should I get next? →</Link></div>
      </>}
    </div>
  );
}
