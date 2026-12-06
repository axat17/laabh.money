import { useData } from '../../lib/data';
import { usd } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { usePageTitle } from '../../lib/usePageTitle';
import { PRESETS, planSpend } from '../../lib/tools/planner';
import { NoCards, ToolHeader, hasSpend, num, useToolCtx } from './shared';
import { Link } from 'react-router-dom';

export default function PlannerPage() {
  usePageTitle('Spend planner');
  const { categories } = useData();
  const { wallet, actions, ctx, owned, pct } = useToolCtx();
  const today = useToday();
  const sp = wallet.spendProfile;
  const plan = planSpend(owned, sp, today, ctx, pct);
  const set = (id: string, v: number) => actions.setSpend({ ...sp, [id]: v });
  return (
    <div className="stack">
      <ToolHeader title="Spend planner" intro="Enter what you spend each month. We find the best card in your wallet for each category and estimate yearly rewards. Estimates only; your own habits and the issuers' terms decide the real numbers." />
      <section className="panel" aria-labelledby="pl-in">
        <h2 id="pl-in">Monthly spending</h2>
        <div className="chips" role="group" aria-label="Presets">
          {PRESETS.map(p => <button key={p.id} className="chip" aria-pressed="false" onClick={() => actions.setSpend(p.spend)}>{p.label}</button>)}
          <button className="chip" aria-pressed="false" onClick={() => actions.setSpend({})}>Clear</button>
        </div>
        <div className="tool-inputs">
          {categories.map(c => (
            <label key={c.id} className="tool-field"><span>{c.icon} {c.label}</span>
              <span className="row"><span aria-hidden="true">$</span><input type="number" inputMode="decimal" min={0} step={10} value={sp[c.id] ?? ''} placeholder="0" onChange={e => set(c.id, num(e.target.value))} aria-label={`${c.label} monthly spend in dollars`} /></span>
            </label>
          ))}
        </div>
        <label className="tool-field"><span>Share of statement credits you will realistically use: <strong>{pct}%</strong></span>
          <input type="range" min={0} max={100} step={5} value={pct} onChange={e => actions.setSettings({ creditUsagePct: Number(e.target.value) })} aria-label="Credit usage percent" />
        </label>
      </section>
      {!owned.length ? <NoCards /> : !hasSpend(sp) ? <div className="notice" role="status">Pick a preset or type your monthly spending above to see results.</div> : (
        <section aria-labelledby="pl-out" className="stack">
          <h2 id="pl-out">Your result</h2>
          <div className="stats" aria-live="polite">
            <div className="stat hl"><div className="n" data-testid="plan-net">{usd(plan.net)}</div><div className="l">net per year (rewards + usable credits − fees)</div></div>
            <div className="stat"><div className="n" data-testid="plan-gross">{usd(plan.gross)}</div><div className="l">projected rewards per year</div></div>
            <div className="stat"><div className="n">{usd(plan.credits)}</div><div className="l">usable credits at {pct}%</div></div>
            <div className="stat"><div className="n">{usd(plan.fees)}</div><div className="l">annual fees</div></div>
          </div>
          <div className="tablewrap panel">
            <table>
              <caption className="sr-only">Best card per category</caption>
              <thead><tr><th>Category</th><th className="right">Monthly</th><th>Best card</th><th>Why</th><th className="right">Per year</th></tr></thead>
              <tbody>{plan.rows.map(r => (
                <tr key={r.category}><td>{categories.find(c => c.id === r.category)?.label ?? r.category}</td><td className="right">{usd(r.monthly)}</td>
                  <td><Link to={`/card/${r.card.id}`}>{r.card.name}</Link></td><td className="small muted">{r.rate.reason}{r.rate.portalOnly ? ' (portal/direct booking only)' : ''}</td><td className="right">{usd(r.annual)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="small muted">Caps are applied per year (rotating categories count for one quarter). Credits and fees are counted once per card. Point values come from your valuation setting on the <Link to="/best">Best card</Link> page.</p>
          <Link className="btn" to="/add-next">See which card to add next</Link>
        </section>
      )}
    </div>
  );
}
