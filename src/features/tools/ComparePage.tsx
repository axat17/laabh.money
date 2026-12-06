import { useSearchParams } from 'react-router-dom';
import { useData } from '../../lib/data';
import { usd } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { usePageTitle } from '../../lib/usePageTitle';
import { planSpend, usableCredits } from '../../lib/tools/planner';
import { rateFor } from '../../lib/earn';
import { annualValue } from '../../lib/periods';
import { CardArt } from '../../components/CardArt';
import { ToolHeader, hasSpend, useToolCtx } from './shared';
import { Link } from 'react-router-dom';

export default function ComparePage() {
  usePageTitle('Compare cards');
  const { categories } = useData();
  const { cards, wallet, ctx, pct } = useToolCtx();
  const today = useToday();
  const [sp, setSp] = useSearchParams();
  const ids = (sp.get('cards') ?? '').split(',').filter(Boolean).slice(0, 3);
  const sel = ids.map(id => cards.find(c => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c);
  const setIds = (n: string[]) => setSp(n.length ? { cards: n.join(',') } : {}, { replace: true });
  const spend = wallet.spendProfile; const has = hasSpend(spend);
  const net = (c: typeof sel[0]) => { const p = planSpend([c], spend, today, ctx, pct); return p; };
  const add = (id: string) => { if (id && !ids.includes(id) && ids.length < 3) setIds([...ids, id]); };
  return (
    <div className="stack">
      <ToolHeader title="Compare cards" intro="Pick two or three cards. The URL updates so you can share or bookmark the comparison." />
      <div className="panel row">
        <label>Add a card <select value="" onChange={e => add(e.target.value)} disabled={ids.length >= 3}>
          <option value="">{ids.length >= 3 ? 'Maximum 3 cards' : 'Choose a card…'}</option>
          {cards.filter(c => !ids.includes(c.id)).map(c => <option key={c.id} value={c.id}>{c.issuer} {c.name}</option>)}</select></label>
        {sel.map(c => <button key={c.id} className="chip" onClick={() => setIds(ids.filter(i => i !== c.id))} aria-label={`Remove ${c.name}`}>{c.name} ✕</button>)}
      </div>
      {sel.length < 2 ? <div className="notice" role="status">Choose at least two cards to compare.</div> : (
        <div className="panel tablewrap">
          <table>
            <caption className="sr-only">Card comparison</caption>
            <thead><tr><th scope="col">&nbsp;</th>{sel.map(c => <th key={c.id} scope="col"><CardArt card={c} small /><Link to={`/card/${c.id}`}>{c.name}</Link></th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">Annual fee</th>{sel.map(c => <td key={c.id}>{usd(c.annualFeeUsd)}{c.firstYearAnnualFeeWaived ? ' (first year waived)' : ''}</td>)}</tr>
              <tr><th scope="row">Reward currency</th>{sel.map(c => <td key={c.id}>{c.currency} ({ctxCpp(c, ctx)}¢)</td>)}</tr>
              <tr><th scope="row">Foreign transaction fee</th>{sel.map(c => <td key={c.id}>{c.foreignTxFeePct}%</td>)}</tr>
              <tr><th scope="row">Sign-up bonus</th>{sel.map(c => <td key={c.id}>{c.signupBonus ? `${c.signupBonus.amount.toLocaleString()} ${c.signupBonus.unit === 'usd' ? 'USD' : c.signupBonus.unit} after ${usd(c.signupBonus.spendUsd)} in ${c.signupBonus.months} mo` : 'None listed'}</td>)}</tr>
              {categories.map(cat => {
                const rs = sel.map(c => rateFor(c, cat.id, today, ctx));
                const best = Math.max(...rs.map(r => r.centsPerDollar));
                return <tr key={cat.id}><th scope="row">{cat.icon} {cat.label}</th>{rs.map(r => <td key={r.card.id}><span className={r.centsPerDollar === best && rs.some(x => x.centsPerDollar < best) ? 'badge good' : ''}>{r.multiplier}x</span> <span className="small muted">≈ {r.centsPerDollar.toFixed(1).replace(/\.0$/, '')}¢/$</span>{r.cap && <div className="small muted">cap {usd(r.cap.amountUsd)}/{r.cap.period}</div>}</td>)}</tr>;
              })}
              <tr><th scope="row">Credits (face value / yr)</th>{sel.map(c => <td key={c.id}>{usd(c.benefits.reduce((s, b) => s + annualValue(b), 0))}<ul className="small muted">{c.benefits.map(b => <li key={b.id}>{b.name} ({usd(b.valueUsd)} {b.period})</li>)}</ul></td>)}</tr>
              <tr><th scope="row">Usable credits at {pct}%</th>{sel.map(c => <td key={c.id}>{usd(usableCredits(c, pct))}</td>)}</tr>
              {has ? <>
                <tr><th scope="row">Rewards on your spend (alone)</th>{sel.map(c => <td key={c.id}>{usd(net(c).gross)}</td>)}</tr>
                <tr><th scope="row">Net value per year</th>{sel.map(c => <td key={c.id}><strong>{usd(net(c).net)}</strong></td>)}</tr>
              </> : <tr><th scope="row">Net value</th><td colSpan={sel.length}><Link to="/planner">Enter your spending</Link> to see net value for your profile.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <p className="small muted">Net value = rewards on your spend profile if this card were used for everything + usable credits − annual fee. Informational only.</p>
    </div>
  );
}
function ctxCpp(c: Parameters<typeof rateFor>[0], ctx: Parameters<typeof rateFor>[3]) { return rateFor(c, 'other', '2026-01-01', ctx).cpp; }
