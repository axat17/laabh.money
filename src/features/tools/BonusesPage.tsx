import { useId } from 'react';
import { Link } from 'react-router-dom';
import { CardArt } from '../../components/CardArt';
import { PageIntro } from '../../components/ui';
import { addDays, addMonths, diffDays, prettyDate } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import type { Card } from '../../lib/schema';
import { bonusStatus } from '../../lib/tools/planner';
import { bonusWords, paceWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { CalendarButton, dollars, Stepper, useToolCtx } from './shared';

function BonusCard({ c }: { c: Card }) {
  const { wallet, actions } = useToolCtx();
  const today = useToday();
  const id = useId();
  const b = c.signupBonus!; const p = wallet.bonusProgress[c.id];
  const st = p ? bonusStatus(p.startDate, b.months, b.spendUsd, p.spentUsd, today, addMonths, diffDays) : null;
  const pace = st ? paceWords(st.remaining, st.daysLeft) : null;
  return (
    <section className="panel stack" aria-labelledby={`b-${c.id}`}>
      <div className="row"><CardArt card={c} small /><h2 id={`b-${c.id}`} style={{ margin: 0 }}><Link to={`/card/${c.id}`}>{shortName(c)}</Link></h2></div>
      <p className="tool-big" style={{ margin: 0 }}>Spend {dollars(b.spendUsd)} in {b.months} months → get <strong>{bonusWords(b)}</strong>{b.estValueUsd != null && b.unit !== 'usd' ? <> (about <span className="money">{dollars(b.estValueUsd)}</span>)</> : null}.</p>
      <div className="stack-sm">
        <label className="stepper-label" htmlFor={id}>When did you get this card?</label>
        <input id={id} type="date" value={p?.startDate ?? ''} max={today} onChange={e => actions.setBonus(c.id, e.target.value ? { startDate: e.target.value, spentUsd: p?.spentUsd ?? 0 } : null)} />
      </div>
      {!p || !st ? <p className="muted" style={{ margin: 0 }}>Tell us the day you got it, and we’ll show how much to spend each week.</p> : <>
        <Stepper label="How much have you spent on it so far?" value={p.spentUsd} onChange={v => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: v })} step={100} />
        <div className="progress" role="progressbar" aria-label="Welcome bonus progress" aria-valuemin={0} aria-valuemax={b.spendUsd} aria-valuenow={Math.min(p.spentUsd, b.spendUsd)}><i style={{ width: `${st.pct}%` }} /></div>
        {st.done ? <p className="note good" style={{ margin: 0 }}>You did it! 🎉 The bonus should show up in a few weeks.</p>
          : st.expired ? <p className="note" style={{ margin: 0 }}>The time for this bonus ended on {prettyDate(st.deadline)}. Your bank can tell you more.</p>
          : <p style={{ margin: 0 }} data-testid="bonus-left">You’ve spent {dollars(p.spentUsd)} of {dollars(b.spendUsd)}. <strong>{dollars(st.remaining)} to go by {prettyDate(st.deadline)}</strong>{pace ? ` — ${pace}.` : '.'}</p>}
      </>}
    </section>
  );
}

export default function BonusesPage() {
  const { owned, wallet } = useToolCtx();
  const today = useToday();
  const list = owned.filter(c => c.signupBonus);
  const events: IcsEvent[] = [];
  for (const c of list) {
    const p = wallet.bonusProgress[c.id]; const b = c.signupBonus!;
    if (!p) continue;
    const st = bonusStatus(p.startDate, b.months, b.spendUsd, p.spentUsd, today, addMonths, diffDays);
    if (st.deadline < today || st.done) continue;
    events.push({ uid: `${c.id}-bonus-deadline`, date: st.deadline, summary: `Last day for your ${shortName(c)} welcome bonus`, description: `Spend ${dollars(b.spendUsd)} in total by today to get ${bonusWords(b)}.` });
    const early = addDays(st.deadline, -14); if (early >= today) events.push({ uid: `${c.id}-bonus-2wk`, date: early, summary: `2 weeks left: ${shortName(c)} welcome bonus`, description: `Check how much you still need to spend.` });
  }
  return (
    <div className="stack">
      <PageIntro emoji="🎉" title="Welcome bonus tracker" what="New cards give a big welcome bonus if you spend enough in the first few months. See how close you are." />
      {!list.length ? (
        <div className="panel stack center" role="status">
          <p style={{ margin: 0, fontSize: '1.1rem' }}>None of your cards have a welcome bonus we know about. Just got a new card? Add it, and it will show up here.</p>
          <div><Link className="btn big" to="/">🃏 Add a card</Link></div>
        </div>
      ) : <>
        {list.map(c => <BonusCard key={c.id} c={c} />)}
        <CalendarButton events={events} name="Laabh welcome bonuses" file="laabh-welcome-bonus.ics" />
        <details className="more-info"><summary>Good to know</summary><div className="more-body stack-sm">
          {list.filter(c => c.signupBonus?.note).map(c => <p key={c.id}>{shortName(c)}: {c.signupBonus!.note}</p>)}
          <p style={{ margin: 0 }}>We guess the last day by adding the months to the day you got the card. Your bank’s offer letter has the exact date.</p>
        </div></details>
      </>}
    </div>
  );
}
