import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { NoCardsYet, PageIntro } from '../components/ui';
import { buildInstances, moneyLeft, type BenefitInstance } from '../lib/benefits';
import { useData } from '../lib/data';
import { monthName } from '../lib/dates';
import { downloadText, usd } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { benefitEmoji, deadlineGroups, howOften, issuerShort, moneyTitle, plainify, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';

function MonthPicker({ card }: { card: Card }) {
  const { actions } = useWallet();
  const today = useToday();
  const ty = Number(today.slice(0, 4));
  const [m, setM] = useState('');
  const [y, setY] = useState('');
  const save = (mm: string, yy: string) => { if (mm && yy) actions.setOpenDate(card.id, `${yy}-${mm.padStart(2, '0')}-01`); };
  return (
    <div className="month-picker" role="group" aria-label={`When did you get your ${shortName(card)}?`}>
      <span style={{ fontWeight: 700 }}>When did you get this card?</span>
      <select aria-label="Month" value={m} onChange={e => { setM(e.target.value); save(e.target.value, y); }}>
        <option value="">Month</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1)}>{monthName(i + 1)}</option>)}
      </select>
      <select aria-label="Year" value={y} onChange={e => { setY(e.target.value); save(m, e.target.value); }}>
        <option value="">Year</option>{Array.from({ length: 30 }, (_, i) => String(ty - i)).map(v => <option key={v} value={v}>{v}</option>)}
      </select>
    </div>
  );
}

function Item({ i, onToggle }: { i: BenefitInstance; onToggle: () => void }) {
  const { benefit: b, card } = i;
  const title = moneyTitle(b);
  return (
    <li className="fm-item">
      <span className="fm-emoji" aria-hidden="true">{benefitEmoji(b.name)}</span>
      <div>
        <p className="fm-title">{title}</p>
        <p className="fm-from">from your {shortName(card)} · {howOften(b.period, b.resetBasis).replace(/ \(.*\)$/, '')}</p>
        {!i.used && <p className="fm-how">How: {plainify(b.howToUse ?? b.description)}</p>}
        {!i.used && b.enrollmentRequired && <span className="signup-badge">✍️ Needs a quick sign-up first: turn it on once in your {issuerShort(card.issuer)} app</span>}
      </div>
      <div className="fm-actions">
        {i.usedKey
          ? <button type="button" className={`btn toggle used-btn ${i.used ? '' : 'secondary'}`} aria-pressed={i.used} onClick={onToggle} aria-label={`${i.used ? 'Used' : 'I used it'}: ${title} from ${shortName(card)}`}>
              {i.used ? '✓ Used — undo' : 'I used it ✓'}</button>
          : <MonthPicker card={card} />}
      </div>
    </li>
  );
}

export default function FreeMoneyPage() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const inst = useMemo(() => buildInstances(cards, wallet, today).filter(i => i.benefit.valueUsd > 0 && !i.expired), [cards, wallet, today]);
  const left = moneyLeft(cards, wallet, today);
  const open = inst.filter(i => !i.used);
  const done = inst.filter(i => i.used);
  // one month picker per card: keep only the first card-year item without a date per card
  const seen = new Set<string>();
  const openShown = open.filter(i => i.usedKey || (!seen.has(i.card.id) && seen.add(i.card.id)));
  const groups = deadlineGroups(openShown, today);
  // Same yearly total as the card pages ("Free money — up to $X a year"), incl. card-year money still waiting for a month.
  const total = left.used + left.remaining + left.missed + left.pendingOpenDate;
  const pct = total ? Math.round((left.used / total) * 100) : 0;
  const download = () => downloadText('laabh-reminders.ics', buildIcs(benefitEvents(cards, wallet, today), { leadDays: wallet.settings.leadDays, now: new Date(), calName: 'Laabh free money reminders' }), 'text/calendar');
  const intro = <PageIntro emoji="🎁" title="Free money" what="Your cards give you free money for certain things. If you don’t use it in time, it disappears. Tick it off when you use it." />;
  if (!wallet.cardIds.length) return <div className="stack">{intro}<NoCardsYet why="Add your cards first. Then we’ll show the free money they give you." /></div>;
  if (!inst.length) return <div className="stack">{intro}<div className="panel"><p>Your cards don’t give free money like this. That’s OK — they still pay you back when you shop.</p><Link to="/which-card">See which card to use →</Link></div></div>;
  return (
    <div className="stack">
      {intro}
      {total > 0 && (
        <section className="panel stack-sm" aria-label="Your progress">
          <p style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
            {left.used > 0 ? <>You’ve used {usd(left.used)} of {usd(total)} this year 🎉</> : <>Your cards give you up to {usd(total)} of free money a year. Let’s start! 💪</>}
          </p>
          <div className="progress" role="progressbar" aria-label="Free money used this year" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /></div>
        </section>
      )}
      <section className="panel stack-sm">
        <button type="button" className="btn big" onClick={download}>📅 Add reminders to my calendar</button>
        <p className="small muted" style={{ margin: 0 }}>Your phone will remind you a week before money runs out.</p>
      </section>
      {groups.map(g => (
        <section key={g.key} className="panel fm-group" aria-labelledby={`g-${g.key}`}>
          <h2 id={`g-${g.key}`}>{g.label}</h2>
          <ul className="list">
            {g.items.map(i => <Item key={`${i.card.id}-${i.benefit.id}`} i={i} onToggle={() => i.usedKey && actions.toggleUsed(i.usedKey)} />)}
          </ul>
        </section>
      ))}
      {open.length === 0 && <p className="note good">You used everything for now. Great job! 🎉</p>}
      {done.length > 0 && (
        <section className="panel fm-group done-list" aria-labelledby="g-done">
          <h2 id="g-done">Done 🎉</h2>
          <ul className="list">{done.map(i => <Item key={`${i.card.id}-${i.benefit.id}`} i={i} onToggle={() => i.usedKey && actions.toggleUsed(i.usedKey)} />)}</ul>
        </section>
      )}
      <p className="small muted">Ticks start fresh when new free money arrives (for example, every month). <Link to="/calendar">See the reminders calendar</Link></p>
    </div>
  );
}
