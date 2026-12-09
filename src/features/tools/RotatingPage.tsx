import { Link } from 'react-router-dom';
import { Plus, Power } from 'lucide-react';
import { addDays, nextQuarter, quarterOf } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { issuerShort, plainify, shortName, tileFor } from '../../lib/plain';
import type { Card, RotatingQuarter } from '../../lib/schema';
import { blockEnd, blockStart, blockWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { ButtonLink } from '../../ui/Button';
import { CardArt } from '../../ui/CardArt';
import { Badge } from '../../ui/Chip';
import { Disclosure } from '../../ui/Disclosure';
import { PageHeader } from '../../ui/PageHeader';
import { ProgressBar } from '../../ui/Progress';
import { Surface } from '../../ui/Surface';
import { cx } from '../../ui/cx';
import { CalendarButton, dollars, Stepper, useLocal, useToolCtx } from './shared';

/** "Grocery stores, dining" — the bank's own label, cleaned of notes in brackets. */
const whereWords = (r: RotatingQuarter) => r.label ? plainify(r.label.replace(/;.*$/, '').replace(/\s*\(excl\.?\s*/i, ' (not ')) : r.categories.map(c => tileFor(c)?.label ?? c).join(', ');

export default function RotatingPage() {
  const { owned, cards, ctx } = useToolCtx();
  const today = useToday();
  const [spent, setSpent] = useLocal<Record<string, number>>('perkpilot.rotating.spent', {});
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
    if (!r) return <div className="rot-block"><h3 className="rot-when">{when}</h3><p className="muted">The bank hasn’t said yet. We’ll show it here when they do.</p></div>;
    const key = `${c.id}|${r.year}Q${r.quarter}`; const s = spent[key] ?? 0;
    return (
      <div className={cx('rot-block', now && 'is-now')}>
        <h3 className="rot-when">{when}</h3>
        <p className="rot-where">{whereWords(r)}</p>
        <p>About <span className="money-text">{dollars(per100(c, r))}</span> back for every $100{r.capUsd ? `, on up to ${dollars(r.capUsd)}` : ''}.</p>
        {r.activationRequired && <Badge tone="info" icon={<Power />}>Turn it on first in your {issuerShort(c.issuer)} app</Badge>}
        {now && r.capUsd && <div className="rot-track">
          <Stepper label="How much have you spent there so far?" value={s} onChange={v => setSpent({ ...spent, [key]: v })} step={50} />
          <ProgressBar value={Math.min(s, r.capUsd)} max={r.capUsd} label="Bonus used" tone="brand" />
          <p className="small">{s >= r.capUsd ? 'You used the whole bonus. Now use another card here.' : `${dollars(r.capUsd - s)} left at the bonus.`}</p>
        </div>}
      </div>
    );
  };
  const examples = cards.filter(c => c.rotatingSchedule.length > 0 && c.status === 'open');
  return (
    <div className="page">
      <PageHeader title="Bonus stores that change every 3 months" what="Some cards give extra money back at different stores every 3 months. You have to turn it on each time." />
      {!rot.length ? (
        <Surface title="None of your cards do this. That’s okay!" description="Cards like these do:" role="status" footer={<ButtonLink to="/" size="lg" icon={<Plus />}>Add a card</ButtonLink>}>
          <ul className="ui-list">
            {examples.map(c => { const r = find(c, cq); return <li key={c.id} className="ui-row"><span className="ui-row-lead"><CardArt card={c} size="sm" /></span><span className="ui-row-main"><Link className="ui-row-title" to={`/card/${c.id}`}>{shortName(c)}</Link>{r && <span className="ui-row-sub">Right now: {whereWords(r)}</span>}</span></li>; })}
          </ul>
        </Surface>
      ) : <>
        {rot.map(c => (
          <Surface key={c.id} aria-labelledby={`r-${c.id}`}>
            <div className="bn-head"><CardArt card={c} size="sm" /><h2 id={`r-${c.id}`} className="bn-title grow"><Link to={`/card/${c.id}`}>{shortName(c)}</Link></h2></div>
            <div className="rot-grid">{block(c, cq, true)}{block(c, nq, false)}</div>
          </Surface>
        ))}
        <CalendarButton events={events} name="PerkPilot bonus stores" file="perkpilot-bonus-stores.ics" />
        <Disclosure summary="Good to know"><p>Banks pick the stores. Sometimes we show them before the bank has said for sure — always check your bank’s app.</p></Disclosure>
      </>}
    </div>
  );
}
