import { Link } from 'react-router-dom';
import { addDays, addMonths, diffDays, prettyDate } from '../../lib/dates';
import { usd } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { usePageTitle } from '../../lib/usePageTitle';
import type { IcsEvent } from '../../lib/ics';
import { bonusStatus } from '../../lib/tools/planner';
import { EmptyState, IcsButton, ToolHeader, num, useToolCtx } from './shared';

export default function BonusesPage() {
  usePageTitle('Sign-up bonus tracker');
  const { owned, wallet, actions } = useToolCtx();
  const today = useToday();
  const list = owned.filter(c => c.signupBonus);
  const events: IcsEvent[] = [];
  for (const c of list) {
    const p = wallet.bonusProgress[c.id]; const b = c.signupBonus!;
    if (!p) continue;
    const st = bonusStatus(p.startDate, b.months, b.spendUsd, p.spentUsd, today, addMonths, diffDays);
    if (st.deadline < today) continue;
    events.push({ uid: `${c.id}-bonus-deadline`, date: st.deadline, summary: `Sign-up bonus deadline: ${c.name}`, description: `Spend ${usd(b.spendUsd)} by this date to earn ${b.amount.toLocaleString()} ${b.unit === 'usd' ? 'USD' : b.unit}.` });
    const early = addDays(st.deadline, -14); if (early >= today) events.push({ uid: `${c.id}-bonus-2wk`, date: early, summary: `Two weeks left: ${c.name} sign-up bonus`, description: `Remaining spend: ${usd(st.remaining)}.` });
  }
  return (
    <div className="stack">
      <ToolHeader title="Sign-up bonus tracker" intro="Enter the date you opened each card to see how much to spend, by when, and at what daily pace." />
      {!list.length ? (
        <EmptyState to="/cards" cta="Add a card">None of the cards in your wallet list a sign-up bonus in our data. Add a newly opened card to track its bonus.</EmptyState>
      ) : (
        <>
          <div className="row"><IcsButton events={events} name="Laabh sign-up bonuses" file="laabh-bonuses.ics" /></div>
          <div className="month-grid">
            {list.map(c => {
              const b = c.signupBonus!; const p = wallet.bonusProgress[c.id];
              const st = p ? bonusStatus(p.startDate, b.months, b.spendUsd, p.spentUsd, today, addMonths, diffDays) : null;
              return (
                <section key={c.id} className="panel stack" aria-labelledby={`b-${c.id}`}>
                  <h2 id={`b-${c.id}`}><Link to={`/card/${c.id}`}>{c.name}</Link></h2>
                  <p>{b.amount.toLocaleString()} {b.unit === 'usd' ? 'USD' : b.unit} after {usd(b.spendUsd)} in {b.months} months{b.estValueUsd != null && <> (≈ {usd(b.estValueUsd)})</>}.</p>
                  {b.note && <p className="small muted">{b.note}</p>}
                  <label>Date you opened the card <input type="date" value={p?.startDate ?? ''} max={today} onChange={e => actions.setBonus(c.id, e.target.value ? { startDate: e.target.value, spentUsd: p?.spentUsd ?? 0 } : null)} /></label>
                  {p && st && (
                    <>
                      <label>Spent so far ($) <input type="number" min={0} value={p.spentUsd || ''} placeholder="0" onChange={e => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: num(e.target.value) })} /></label>
                      <div className="meter good" role="progressbar" aria-valuemin={0} aria-valuemax={b.spendUsd} aria-valuenow={Math.min(p.spentUsd, b.spendUsd)} aria-label="Spend progress"><i style={{ width: `${st.pct}%` }} /></div>
                      {st.done ? <p><span className="badge good">Spend requirement met</span></p>
                        : st.expired ? <p><span className="badge bad">Window ended {prettyDate(st.deadline)}</span> Check with the issuer.</p>
                        : <dl className="facts"><dt>Still to spend</dt><dd>{usd(st.remaining)}</dd><dt>Deadline</dt><dd>{prettyDate(st.deadline)}</dd><dt>Days left</dt><dd>{st.daysLeft}</dd><dt>Daily pace</dt><dd>{usd(st.perDay, 2)} per day ({usd(st.perWeek)} per week)</dd></dl>}
                    </>
                  )}
                </section>
              );
            })}
          </div>
          <p className="small muted">The deadline is estimated as the open date plus the bonus window; issuers usually count from account opening or approval, so confirm in your offer terms.</p>
        </>
      )}
    </div>
  );
}
