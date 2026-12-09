import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { addDays, addMonths, diffDays, prettyDate } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import type { Card } from '../../lib/schema';
import { bonusStatus } from '../../lib/tools/planner';
import { bonusWords, paceWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { ButtonLink } from '../../ui/Button';
import { Callout } from '../../ui/Callout';
import { CardArt } from '../../ui/CardArt';
import { Disclosure } from '../../ui/Disclosure';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { ProgressBar } from '../../ui/Progress';
import { Surface } from '../../ui/Surface';
import { CalendarButton, dollars, Stepper, useToolCtx } from './shared';
import { Button as AntBtn, Input } from 'antd';
import { parseMoney } from '../../lib/v5/purchase';

/** "I just spent $40": add (or take away) a purchase instead of retyping the total. */
function AddPurchase({ name, onAdd }: { name: string; onAdd: (delta: number) => void }) {
  const id = useId();
  const [t, setT] = useState('');
  const n = parseMoney(t);
  return (
    <div className="bn-add">
      <label className="stepper-label" htmlFor={id}>Add a purchase</label>
      <div className="bn-add-row">
        <Input id={id} size="large" prefix="$" inputMode="decimal" placeholder="Like 40" value={t} onChange={e => setT(e.target.value.replace(/[^0-9.,]/g, ''))} aria-label={`Amount to add to ${name}`} />
        <AntBtn size="large" disabled={!(n > 0)} aria-label={`Add ${dollars(n)} to ${name}`} onClick={() => { onAdd(n); setT(''); }}>Add</AntBtn>
        <AntBtn size="large" disabled={!(n > 0)} aria-label={`Take ${dollars(n)} away from ${name}`} onClick={() => { onAdd(-n); setT(''); }}>Take away</AntBtn>
      </div>
    </div>
  );
}

function BonusCard({ c }: { c: Card }) {
  const { wallet, actions } = useToolCtx();
  const today = useToday();
  const id = useId();
  const b = c.signupBonus!; const p = wallet.bonusProgress[c.id];
  const st = p ? bonusStatus(p.startDate, b.months, b.spendUsd, p.spentUsd, today, addMonths, diffDays) : null;
  const pace = st ? paceWords(st.remaining, st.daysLeft) : null;
  return (
    <Surface className="bn-card" aria-labelledby={`b-${c.id}`}>
      <div className="bn-head">
        <CardArt card={c} size="sm" />
        <div className="grow">
          <h2 id={`b-${c.id}`} className="bn-title"><Link to={`/card/${c.id}`}>{shortName(c)}</Link></h2>
          <p className="bn-offer">Spend {dollars(b.spendUsd)} in {b.months} months → get <strong>{bonusWords(b)}</strong>{b.estValueUsd != null && b.unit !== 'usd' ? <> (about <span className="money-text">{dollars(b.estValueUsd)}</span>)</> : null}.</p>
        </div>
      </div>
      <div className="bn-body">
        <div className="bn-date">
          <label className="stepper-label" htmlFor={id}>When did you get this card?</label>
          <input id={id} type="date" value={p?.startDate ?? ''} max={today} onChange={e => actions.setBonus(c.id, e.target.value ? { startDate: e.target.value, spentUsd: p?.spentUsd ?? 0 } : null)} />
        </div>
        {!p || !st ? <p className="muted">Tell us the day you got it, and we’ll show how much to spend each week.</p> : <>
          <Stepper label="How much have you spent on it so far?" value={p.spentUsd} onChange={v => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: v })} step={100} />
          <AddPurchase name={shortName(c)} onAdd={d => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: Math.max(0, p.spentUsd + d) })} />
          <div className="bn-progress">
            <ProgressBar value={Math.min(p.spentUsd, b.spendUsd)} max={b.spendUsd} label="Welcome bonus progress" tone={st.done ? 'success' : 'brand'} />
            {st.done ? <Callout tone="success">You did it! The bonus should show up in a few weeks.</Callout>
              : st.expired ? <Callout tone="warning">The time for this bonus ended on {prettyDate(st.deadline)}. Your bank can tell you more.</Callout>
              : <>
                <p data-testid="bonus-left">You’ve spent {dollars(p.spentUsd)} of {dollars(b.spendUsd)}. <strong>{dollars(st.remaining)} to go by {prettyDate(st.deadline)}</strong>.</p>
                <p className="bn-pace" data-testid="bonus-pace"><strong>{st.daysLeft} {st.daysLeft === 1 ? 'day' : 'days'} left.</strong>{pace ? ` Spend ${pace} to make it.` : ''}</p>
              </>}
          </div>
        </>}
      </div>
    </Surface>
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
    <div className="page">
      <PageHeader title="Welcome bonus tracker" what="New cards give a big welcome bonus if you spend enough in the first few months. See how close you are." />
      {!list.length ? (
        <Surface padding="lg"><EmptyState art="gift" compact title="No welcome bonus to track" role="status" action={<ButtonLink to="/" size="lg" icon={<Plus />}>Add a card</ButtonLink>}>
          <p>None of your cards have a welcome bonus we know about. Just got a new card? Add it, and it will show up here.</p>
        </EmptyState></Surface>
      ) : <>
        <div className="bn-grid">{list.map(c => <BonusCard key={c.id} c={c} />)}</div>
        <CalendarButton events={events} name="PerkPilot welcome bonuses" file="perkpilot-welcome-bonus.ics" />
        <Disclosure summary="Good to know">
          {list.filter(c => c.signupBonus?.note).map(c => <p key={c.id}>{shortName(c)}: {c.signupBonus!.note}</p>)}
          <p>We guess the last day by adding the months to the day you got the card. Your bank’s offer letter has the exact date.</p>
        </Disclosure>
      </>}
    </div>
  );
}
