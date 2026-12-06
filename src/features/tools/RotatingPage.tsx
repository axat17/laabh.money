import { Link } from 'react-router-dom';
import { useData } from '../../lib/data';
import { addDays, nextQuarter, prettyDate, quarterOf } from '../../lib/dates';
import { usd } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { usePageTitle } from '../../lib/usePageTitle';
import type { IcsEvent } from '../../lib/ics';
import type { RotatingQuarter } from '../../lib/schema';
import { EmptyState, IcsButton, ToolHeader, num, qEnd, qStart, useLocal, useToolCtx } from './shared';

export default function RotatingPage() {
  usePageTitle('Rotating categories');
  const { categories } = useData();
  const { owned } = useToolCtx();
  const today = useToday();
  const [spent, setSpent] = useLocal<Record<string, number>>('laabh.rotating.spent', {});
  const cq = quarterOf(today), nq = nextQuarter(cq);
  const rot = owned.filter(c => c.rotatingSchedule.length > 0);
  const find = (c: typeof rot[0], q: { year: number; quarter: number }) => c.rotatingSchedule.find(r => r.year === q.year && r.quarter === q.quarter);
  const events: IcsEvent[] = [];
  for (const c of rot) for (const q of [cq, nq]) {
    const r = find(c, q); if (!r) continue;
    const start = qStart(q.year, q.quarter);
    if (r.activationRequired) {
      const d = start > today ? addDays(start, -14) > today ? addDays(start, -14) : today : today;
      events.push({ uid: `${c.id}-${q.year}Q${q.quarter}-activate`, date: d, summary: `Activate ${c.name} Q${q.quarter} bonus categories`, description: `${r.label ?? r.categories.join(', ')} at ${r.multiplier}x. Activate on the issuer site or app before the quarter's spending.` });
    }
    events.push({ uid: `${c.id}-${q.year}Q${q.quarter}-end`, date: qEnd(q.year, q.quarter), summary: `Last day of ${c.name} Q${q.quarter} bonus quarter`, description: r.capUsd ? `Bonus applies to the first ${usd(r.capUsd)} in the quarter.` : undefined });
  }
  const block = (cardId: string, r: RotatingQuarter | undefined, label: string, current: boolean) => {
    if (!r) return <div className="panel"><h3>{label}</h3><p className="muted small">Not announced in our data yet. Check the issuer.</p></div>;
    const key = `${cardId}|${r.year}Q${r.quarter}`; const s = spent[key] ?? 0;
    const pct = r.capUsd ? Math.min(100, (s / r.capUsd) * 100) : 0;
    return (
      <div className="panel stack">
        <h3>{label}: Q{r.quarter} {r.year} <span className="badge">{r.multiplier}x</span> {r.activationRequired && <span className="badge warn">Activation required</span>}</h3>
        <p>{r.label ?? r.categories.map(id => categories.find(c => c.id === id)?.label ?? id).join(', ')}</p>
        <p className="small muted">{prettyDate(qStart(r.year, r.quarter))} to {prettyDate(qEnd(r.year, r.quarter))}{r.capUsd ? ` · bonus on first ${usd(r.capUsd)} per quarter` : ''}</p>
        {current && r.capUsd && (
          <div>
            <label>Spent in these categories this quarter ($) <input type="number" min={0} value={s || ''} placeholder="0" onChange={e => setSpent({ ...spent, [key]: num(e.target.value) })} /></label>
            <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={r.capUsd} aria-valuenow={Math.min(s, r.capUsd)} aria-label="Cap progress"><i style={{ width: `${pct}%` }} /></div>
            <p className="small muted">{s >= r.capUsd ? 'Cap reached: further spend earns the base rate.' : `${usd(r.capUsd - s)} left at the bonus rate.`}</p>
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="stack">
      <ToolHeader title="Rotating categories" intro="Cards like Discover it and Freedom Flex change their 5% categories every quarter. Track this quarter and next, and get activation reminders." />
      {!rot.length ? (
        <EmptyState to="/cards" cta="Browse cards">None of the cards in your wallet have rotating categories. Add one (for example Discover it or Chase Freedom Flex) to track it here.</EmptyState>
      ) : (
        <>
          <div className="row"><IcsButton events={events} name="Laabh rotating categories" file="laabh-rotating.ics" /></div>
          {rot.map(c => (
            <section key={c.id} className="stack" aria-labelledby={`r-${c.id}`}>
              <h2 id={`r-${c.id}`}><Link to={`/card/${c.id}`}>{c.name}</Link></h2>
              <div className="month-grid">{block(c.id, find(c, cq), 'This quarter', true)}{block(c.id, find(c, nq), 'Next quarter', false)}</div>
            </section>
          ))}
          <p className="small muted">Quarterly categories are announced by issuers; entries marked in our data as pre-announcement may change. Always confirm on the issuer site.</p>
        </>
      )}
    </div>
  );
}
