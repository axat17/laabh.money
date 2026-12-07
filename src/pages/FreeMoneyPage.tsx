import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Check, ChevronRight, PenLine } from 'lucide-react';
import { NoCardsYet } from '../components/ui';
import { buildInstances, moneyLeft, type BenefitInstance } from '../lib/benefits';
import { useData } from '../lib/data';
import { monthName, prettyDate } from '../lib/dates';
import { downloadText, usd } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { deadlineGroups, endsThisMonth, howOften, issuerShort, money100, moneyTitle, plainify, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { Button } from '../ui/Button';
import { CardArt } from '../ui/CardArt';
import { Badge, FilterChip } from '../ui/Chip';
import { Disclosure } from '../ui/Disclosure';
import { EmptyState } from '../ui/EmptyState';
import { PageHeader } from '../ui/PageHeader';
import { ProgressBar } from '../ui/Progress';
import { Stat, Surface } from '../ui/Surface';
import { useToast } from '../ui/Toast';
import { cx } from '../ui/cx';

function MonthPicker({ card }: { card: Card }) {
  const { actions } = useWallet();
  const today = useToday();
  const ty = Number(today.slice(0, 4));
  const [m, setM] = useState('');
  const [y, setY] = useState('');
  const save = (mm: string, yy: string) => { if (mm && yy) actions.setOpenDate(card.id, `${yy}-${mm.padStart(2, '0')}-01`); };
  return (
    <div className="fm-picker" role="group" aria-label={`When did you get your ${shortName(card)}?`}>
      <span className="fm-picker-q">When did you get this card?</span>
      <span className="fm-picker-ctl">
        <select aria-label="Month" value={m} onChange={e => { setM(e.target.value); save(e.target.value, y); }}>
          <option value="">Month</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1)}>{monthName(i + 1)}</option>)}
        </select>
        <select aria-label="Year" value={y} onChange={e => { setY(e.target.value); save(m, e.target.value); }}>
          <option value="">Year</option>{Array.from({ length: 30 }, (_, i) => String(ty - i)).map(v => <option key={v} value={v}>{v}</option>)}
        </select>
      </span>
    </div>
  );
}

const keyOf = (i: BenefitInstance) => `${i.card.id}-${i.benefit.id}`;

function Item({ i, groupDate, onToggle, justDone }: { i: BenefitInstance; groupDate?: string | null; onToggle: () => void; justDone?: boolean }) {
  const { benefit: b, card } = i;
  const title = moneyTitle(b);
  const ends = i.endDate && i.endDate < '9999' && i.endDate !== groupDate ? `Ends ${prettyDate(i.endDate, false)}` : null;
  return (
    <li className={cx('fm-item', i.used && 'is-used', justDone && 'is-just-done')}>
      <span className="fm-rail" aria-hidden="true"><span className="fm-dot" /></span>
      <span className="fm-art"><CardArt card={card} size="sm" /></span>
      <div className="fm-main">
        <p className="fm-title">{title}</p>
        <p className="fm-from">from your {shortName(card)} · {howOften(b.period, b.resetBasis).replace(/ \(.*\)$/, '')}{ends ? ` · ${ends}` : ''}</p>
        {!i.used && <p className="fm-how">How: {plainify(b.howToUse ?? b.description)}</p>}
        {!i.used && b.enrollmentRequired && <Badge tone="info" icon={<PenLine />} className="fm-signup">Needs a quick sign-up first: turn it on once in your {issuerShort(card.issuer)} app</Badge>}
      </div>
      <div className="fm-act">
        {i.usedKey
          ? <button type="button" className={cx('fm-check', i.used && 'is-on')} aria-pressed={i.used} onClick={onToggle} aria-label={`${i.used ? 'Used' : 'I used it'}: ${title} from ${shortName(card)}`}>
              <span className="fm-check-box" aria-hidden="true"><Check size={18} strokeWidth={3} /></span>
              <span className="fm-check-text">{i.used ? 'Used — undo' : 'I used it'}</span>
            </button>
          : <MonthPicker card={card} />}
      </div>
    </li>
  );
}

export default function FreeMoneyPage() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const toast = useToast();
  const [only, setOnly] = useState<string | null>(null);
  // Rows ticked a moment ago stay in place briefly so the tick animation can play, then move to "Done".
  const [recent, setRecent] = useState<Set<string>>(new Set());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const all = useMemo(() => buildInstances(cards, wallet, today).filter(i => i.benefit.valueUsd > 0 && !i.expired), [cards, wallet, today]);
  const left = moneyLeft(cards, wallet, today);
  const month = endsThisMonth(all, today);
  const withMoney = [...new Set(all.map(i => i.card.id))].map(id => all.find(i => i.card.id === id)!.card);
  const inst = only ? all.filter(i => i.card.id === only) : all;
  const open = inst.filter(i => !i.used || recent.has(keyOf(i)));
  const done = inst.filter(i => i.used && !recent.has(keyOf(i)));
  const seen = new Set<string>(); // one month picker per card
  const openShown = open.filter(i => i.usedKey || (!seen.has(i.card.id) && seen.add(i.card.id)));
  const groups = deadlineGroups(openShown, today);
  // Same yearly total as the card pages ("Free money — up to $X a year"), incl. card-year money still waiting for a month.
  const total = left.used + left.remaining + left.missed + left.pendingOpenDate;
  const download = () => downloadText('laabh-reminders.ics', buildIcs(benefitEvents(cards, wallet, today), { leadDays: wallet.settings.leadDays, now: new Date(), calName: 'Laabh free money reminders' }), 'text/calendar');
  const toggle = (i: BenefitInstance) => {
    if (!i.usedKey) return;
    const k = keyOf(i), key = i.usedKey, was = i.used;
    actions.toggleUsed(key);
    if (!was) {
      setRecent(s => new Set(s).add(k));
      timers.current.push(window.setTimeout(() => setRecent(s => { const n = new Set(s); n.delete(k); return n; }), 900));
      toast({ text: `Nice! ${moneyTitle(i.benefit)} ticked off`, tone: 'success', action: { label: 'Undo', onClick: () => actions.toggleUsed(key) } });
    }
  };
  const header = (action?: React.ReactNode) => <PageHeader title="Free money" what="Your cards give you free money for certain things. If you don’t use it in time, it disappears. Tick it off when you use it." action={action} />;
  if (!wallet.cardIds.length) return <div className="page">{header()}<NoCardsYet why="Add your cards first. Then we’ll show the free money they give you." /></div>;
  if (!all.length) return (
    <div className="page">{header()}
      <Surface><EmptyState art="gift" compact title="Your cards don’t give free money like this" action={<Link className="text-link" to="/which-card">See which card to use<ChevronRight size={16} aria-hidden="true" /></Link>}>
        <p>Your cards don’t give free money like this. That’s OK — they still pay you back when you shop.</p>
      </EmptyState></Surface>
    </div>
  );
  return (
    <div className="page fm-page">
      {header()}
      <Surface tone="hero" padding="lg" className="fm-summary" aria-label="Your progress">
        <div className="fm-sum-grid">
          <div className="fm-sum-month">
            <Stat label="Ends this month" value={<span className={month.left > 0 ? 'hero-amt' : undefined} data-testid="ends-this-month">{money100(month.left)}</span>}
              helper={month.left > 0 ? `Use it before ${prettyDate(month.end, false)}.` : month.total > 0 ? 'You used all of it. Nice!' : 'Nothing runs out this month.'} />
          </div>
          <div className="fm-sum-year">
            <p className="fm-year-line">{left.used > 0 ? <>You’ve used <strong className="num">{usd(left.used)}</strong> of <strong className="num" data-testid="year-total">{usd(total)}</strong> this year</> : <>Your cards give you up to <strong className="num" data-testid="year-total">{usd(total)}</strong> of free money a year. Let’s start!</>}</p>
            <ProgressBar value={left.used} max={total || 1} label="Free money used this year" valueText={`${usd(left.used)} of ${usd(total)}`} />
          </div>
          <div className="fm-sum-cal">
            <Button size="lg" icon={<CalendarPlus />} onClick={download}>Add reminders to my calendar</Button>
            <p className="small muted">Your phone will remind you a week before money runs out.</p>
          </div>
        </div>
      </Surface>

      {withMoney.length > 1 && (
        <div className="chips chips-scroll fm-filter" role="group" aria-label="Show free money from">
          <FilterChip selected={only === null} onClick={() => setOnly(null)}>All cards</FilterChip>
          {withMoney.map(c => <FilterChip key={c.id} selected={only === c.id} onClick={() => setOnly(only === c.id ? null : c.id)}>{shortName(c)}</FilterChip>)}
        </div>
      )}

      {groups.map(g => {
        const sum = g.items.filter(i => !i.used).reduce((s, i) => s + i.benefit.valueUsd, 0);
        const soon = g.date === month.end;
        return (
          <Surface key={g.key} className={cx('fm-group', soon && 'is-soon')} title={g.label}
            action={sum > 0 ? <Badge tone={soon ? 'warning' : 'neutral'}>{money100(sum)} to use</Badge> : undefined}>
            <ol className="fm-list" aria-label={g.label}>
              {g.items.map(i => <Item key={keyOf(i)} i={i} groupDate={g.date} justDone={recent.has(keyOf(i))} onToggle={() => toggle(i)} />)}
            </ol>
          </Surface>
        );
      })}
      {open.length === 0 && (
        <Surface><EmptyState art="done" compact title="You used everything for now. Great job!" role="status">New free money shows up here when it comes back.</EmptyState></Surface>
      )}
      {done.length > 0 && (
        <Disclosure className="fm-done" summary={<>Done <span className="muted">· {done.length} used, {money100(done.reduce((s, i) => s + i.benefit.valueUsd, 0))}</span></>} icon={<Check size={18} />}>
          <ol className="fm-list" aria-label="Done">{done.map(i => <Item key={keyOf(i)} i={i} onToggle={() => toggle(i)} />)}</ol>
        </Disclosure>
      )}
      <p className="small muted">Ticks start fresh when new free money arrives (for example, every month). <Link to="/calendar">See the reminders calendar</Link></p>
    </div>
  );
}
