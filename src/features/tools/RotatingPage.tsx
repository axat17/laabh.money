import { Link } from 'react-router-dom';
import { CardArt } from '../../components/CardArt';
import { PageIntro } from '../../components/ui';
import { addDays, nextQuarter, quarterOf } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { issuerShort, plainify, shortName, tileFor } from '../../lib/plain';
import type { Card, RotatingQuarter } from '../../lib/schema';
import { blockEnd, blockStart, blockWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { CalendarButton, dollars, Stepper, useLocal, useToolCtx } from './shared';

/** "Grocery stores, dining" — the bank's own label, cleaned of notes in brackets. */
const whereWords = (r: RotatingQuarter) => r.label ? plainify(r.label.replace(/;.*$/, '').replace(/\s*\(excl\.?\s*/i, ' (not ')) : r.categories.map(c => tileFor(c)?.label ?? c).join(', ');

export default function RotatingPage() {
  const { owned, cards, ctx } = useToolCtx();
  const today = useToday();
  const [spent, setSpent] = useLocal<Record<string, number>>('laabh.rotating.spent', {});
  const cq = quarterOf(today), nq = nextQuarter(cq);
  const rot = owned.filter(c => c.rotatingSchedule.length > 0);
  const find = (c: Card, q: { year: number; quarter: number }) => c.rotatingSchedule.find(r => r.year === q.year && r.quarter === q.quarter);
  const per100 = (c: Card, r: RotatingQuarter) => Math.round(r.multiplier * (ctx.currencies.find(x => x.id === c.currencyId)?.cppDefault ?? 1) * 100) / 100;
  const events: IcsEvent[] = [];
  for (const c of rot) for (const q of [cq, nq]) {
    const r = find(c, q); if (!r) continue;
    const start = blockStart(q.year, q.quarter), name = shortName(c);
    if (r.activationRequired) {
      const early = addDays(start, -14);
      events.push({ uid: `${c.id}-${q.year}-${q.quarter}-activate`, date: start > today ? (early > today ? early : today) : today, summary: `Turn on your ${name} bonus (${blockWords(q.quarter)})`, description: `Extra money back at: ${whereWords(r)}. Turn it on in your ${issuerShort(c.issuer)} app or website.` });
    }
    events.push({ uid: `${c.id}-${q.year}-${q.quarter}-end`, date: blockEnd(q.year, q.quarter), summary: `Last day of your ${name} bonus (${blockWords(q.quarter)})`, description: r.capUsd ? `The bonus counts on the first ${dollars(r.capUsd)} you spend.` : undefined });
  }
  const block = (c: Card, q: { year: number; quarter: number }, now: boolean) => {
    const r = find(c, q);
    const when = `${now ? 'Right now' : 'Next'} (${blockWords(q.quarter)})`;
    if (!r) return <div className="rot-block"><h3>{when}</h3><p className="muted" style={{ margin: 0 }}>The bank hasn’t said yet. We’ll show it here when they do.</p></div>;
    const key = `${c.id}|${r.year}Q${r.quarter}`; const s = spent[key] ?? 0;
    return (
      <div className="rot-block stack-sm">
        <h3>{when}</h3>
        <p className="tool-where" style={{ margin: 0 }}><strong>{whereWords(r)}</strong></p>
        <p style={{ margin: 0 }}>About <span className="money">{dollars(per100(c, r))}</span> back for every $100{r.capUsd ? `, on up to ${dollars(r.capUsd)}` : ''}.</p>
        {r.activationRequired && <p className="signup-badge" style={{ margin: 0 }}>👆 Turn it on first in your {issuerShort(c.issuer)} app</p>}
        {now && r.capUsd && <>
          <Stepper label="How much have you spent there so far?" value={s} onChange={v => setSpent({ ...spent, [key]: v })} step={50} />
          <div className="progress" role="progressbar" aria-label="Bonus used" aria-valuemin={0} aria-valuemax={r.capUsd} aria-valuenow={Math.min(s, r.capUsd)}><i style={{ width: `${Math.min(100, (s / r.capUsd) * 100)}%` }} /></div>
          <p className="small" style={{ margin: 0 }}>{s >= r.capUsd ? 'You used the whole bonus. 🎉 Now use another card here.' : `${dollars(r.capUsd - s)} left at the bonus.`}</p>
        </>}
      </div>
    );
  };
  const examples = cards.filter(c => c.rotatingSchedule.length > 0 && c.status === 'open');
  return (
    <div className="stack">
      <PageIntro emoji="🔄" title="Bonus stores that change every 3 months" what="Some cards give extra money back at different stores every 3 months. You have to turn it on each time." />
      {!rot.length ? (
        <div className="panel stack" role="status">
          <p style={{ margin: 0, fontSize: '1.1rem' }}>None of your cards do this. That’s okay! Cards like these do:</p>
          <ul className="row-list">
            {examples.map(c => { const r = find(c, cq); return <li key={c.id}><CardArt card={c} small /><span className="grow"><Link to={`/card/${c.id}`}>{shortName(c)}</Link>{r && <span className="small muted" style={{ display: 'block' }}>Right now: {whereWords(r)}</span>}</span></li>; })}
          </ul>
          <div><Link className="btn big" to="/">🃏 Add a card</Link></div>
        </div>
      ) : <>
        {rot.map(c => (
          <section key={c.id} className="panel stack" aria-labelledby={`r-${c.id}`}>
            <div className="row"><CardArt card={c} small /><h2 id={`r-${c.id}`} style={{ margin: 0 }}><Link to={`/card/${c.id}`}>{shortName(c)}</Link></h2></div>
            <div className="month-grid">{block(c, cq, true)}{block(c, nq, false)}</div>
          </section>
        ))}
        <CalendarButton events={events} name="Laabh bonus stores" file="laabh-bonus-stores.ics" />
        <details className="more-info"><summary>Good to know</summary><div className="more-body"><p style={{ margin: 0 }}>Banks pick the stores. Sometimes we show them before the bank has said for sure — always check your bank’s app.</p></div></details>
      </>}
    </div>
  );
}
