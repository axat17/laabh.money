import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Collapse, Progress, Select, Tag } from 'antd';
import { BellRing, CalendarPlus, Check, ChevronRight, PenLine } from 'lucide-react';
import { NoCardsYet } from '../components/ui';
import { buildInstances, moneyLeft, type BenefitInstance } from '../lib/benefits';
import { useData } from '../lib/data';
import { monthName, prettyDate } from '../lib/dates';
import { downloadText, usd } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { useNotifications } from '../lib/native/useNotifications';
import { deadlineGroups, endsThisMonth, howOften, issuerShort, money100, moneyTitle, plainify, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { CardArt } from '../ui/CardArt';
import { ChipGroup } from '../kit/Chips';
import { EmptyState } from '../kit/EmptyState';
import { OnVelvet } from '../kit/OnVelvet';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';
import { useToast } from '../kit/toast';
import { UsageBar } from '../features/v5/shared';

function MonthPicker({ card }: { card: Card }) {
  const { actions } = useWallet();
  const today = useToday();
  const ty = Number(today.slice(0, 4));
  const [m, setM] = useState<string>();
  const [y, setY] = useState<string>();
  const save = (mm?: string, yy?: string) => { if (mm && yy) actions.setOpenDate(card.id, `${yy}-${mm.padStart(2, '0')}-01`); };
  return (
    <div className="fm-picker" role="group" aria-label={`When did you get your ${shortName(card)}?`}>
      <span className="fm-picker-q">When did you get this card?</span>
      <span className="fm-picker-ctl">
        <Select aria-label="Month" placeholder="Month" value={m} onChange={v => { setM(v); save(v, y); }} popupMatchSelectWidth={false}
          options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName(i + 1) }))} />
        <Select aria-label="Year" placeholder="Year" value={y} onChange={v => { setY(v); save(m, v); }}
          options={Array.from({ length: 30 }, (_, i) => String(ty - i)).map(v => ({ value: v, label: v }))} />
      </span>
    </div>
  );
}

type Lane = 'monthly' | 'quarterly' | 'semiannual' | 'annual';
const LANES: { value: Lane; label: string }[] = [
  { value: 'monthly', label: 'Every month' }, { value: 'quarterly', label: 'Every 3 months' }, { value: 'semiannual', label: 'Twice a year' }, { value: 'annual', label: 'Once a year' },
];
const keyOf = (i: BenefitInstance) => `${i.card.id}-${i.benefit.id}`;

function Item({ i, groupDate, onToggle, justDone }: { i: BenefitInstance; groupDate?: string | null; onToggle: () => void; justDone?: boolean }) {
  const { benefit: b, card } = i;
  const title = moneyTitle(b);
  const ends = i.endDate && i.endDate < '9999' && i.endDate !== groupDate ? `Ends ${prettyDate(i.endDate, false)}` : null;
  return (
    <li className={`fm-item${i.used ? ' is-used' : ''}${justDone ? ' is-just-done' : ''}`}>
      <span className="fm-art"><CardArt card={card} size="sm" /></span>
      <div className="fm-main">
        <p className="fm-title">{title}</p>
        <p className="fm-from">from your {shortName(card)} · {howOften(b.period, b.resetBasis).replace(/ \(.*\)$/, '')}{ends ? ` · ${ends}` : ''}</p>
        {!i.used && <p className="fm-how">How: {plainify(b.howToUse ?? b.description)}</p>}
        {!i.used && b.enrollmentRequired && <Tag className="fm-signup" icon={<PenLine size={13} aria-hidden="true" />}>Needs a quick sign-up first: turn it on once in your {issuerShort(card.issuer)} app</Tag>}
      </div>
      <div className="fm-act">
        {i.usedKey
          ? <Button className={`fm-check${i.used ? ' is-on' : ''}`} aria-pressed={i.used} onClick={onToggle} aria-label={`${i.used ? 'Used' : 'I used it'}: ${title} from ${shortName(card)}`}>
              <span className="fm-check-box" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
              <span className="fm-check-text">{i.used ? 'Used — undo' : 'I used it'}</span>
            </Button>
          : <MonthPicker card={card} />}
      </div>
    </li>
  );
}

function PhoneReminders() {
  const n = useNotifications();
  const toast = useToast();
  if (!n.supported) return null;
  if (n.permission === 'granted') return <p className="fm-note"><BellRing size={16} aria-hidden="true" />Phone reminders are on. We’ll remind you a week and a day before money runs out.</p>;
  return (
    <Button size="large" icon={<BellRing size={18} aria-hidden="true" />} disabled={n.permission === 'denied'}
      onClick={async () => { const p = await n.enable(); toast({ text: p === 'granted' ? 'Phone reminders are on.' : 'Reminders are off. You can turn them on in your phone settings.', tone: p === 'granted' ? 'success' : 'default' }); }}>
      Turn on phone reminders
    </Button>
  );
}

export default function FreeMoneyPage() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const toast = useToast();
  const [only, setOnly] = useState<string | null>(null);
  const [lane, setLane] = useState<Lane | null>(null);
  // Rows ticked a moment ago stay in place briefly so the tick animation can play, then move to "Done".
  const [recent, setRecent] = useState<Set<string>>(new Set());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const all = useMemo(() => buildInstances(cards, wallet, today).filter(i => i.benefit.valueUsd > 0 && !i.expired), [cards, wallet, today]);
  const left = moneyLeft(cards, wallet, today);
  const month = endsThisMonth(all, today);
  const withMoney = [...new Set(all.map(i => i.card.id))].map(id => all.find(i => i.card.id === id)!.card);
  const inst = all.filter(i => (!only || i.card.id === only) && (!lane || i.benefit.period === lane));
  const open = inst.filter(i => !i.used || recent.has(keyOf(i)));
  const done = inst.filter(i => i.used && !recent.has(keyOf(i)));
  const seen = new Set<string>(); // one month picker per card
  const openShown = open.filter(i => i.usedKey || (!seen.has(i.card.id) && seen.add(i.card.id)));
  const groups = deadlineGroups(openShown, today);
  // Same yearly total as the card pages ("Free money — up to $X a year"), incl. card-year money still waiting for a month.
  const total = left.used + left.remaining + left.missed + left.pendingOpenDate;
  const pct = total > 0 ? Math.round((left.used / total) * 100) : 0;
  const download = () => downloadText('perkpilot-reminders.ics', buildIcs(benefitEvents(cards, wallet, today), { leadDays: wallet.settings.leadDays, now: new Date(), calName: 'PerkPilot free money reminders' }), 'text/calendar');
  const toggle = (i: BenefitInstance) => {
    if (!i.usedKey) return;
    const k = keyOf(i), key = i.usedKey, was = i.used;
    const entry = { date: today, valueUsd: i.benefit.period === 'multiyear' ? i.benefit.valueUsd / 4 : i.benefit.valueUsd };
    actions.toggleUsedWith(key, entry); // remembers the day and the dollar value (undo removes both)
    if (!was) {
      setRecent(s => new Set(s).add(k));
      timers.current.push(window.setTimeout(() => setRecent(s => { const n = new Set(s); n.delete(k); return n; }), 900));
      toast({ text: `Nice! ${moneyTitle(i.benefit)} ticked off`, tone: 'success', action: { label: 'Undo', onClick: () => actions.toggleUsedWith(key, entry) } });
    }
  };
  const header = <PageHeader title="Free money" what="Your cards give you free money for certain things. If you don’t use it in time, it disappears. Tick it off when you use it." />;
  if (!wallet.cardIds.length) return <div className="page">{header}<NoCardsYet why="Add your cards first. Then we’ll show the free money they give you." /></div>;
  if (!all.length) return (
    <div className="page">{header}
      <Panel padding="lg"><EmptyState art="gift" compact title="Your cards don’t give free money like this" action={<Link className="pp-more-link" to="/which-card">See which card to use<ChevronRight size={16} aria-hidden="true" /></Link>}>
        <p>Your cards don’t give free money like this. That’s OK — they still pay you back when you shop.</p>
      </EmptyState></Panel>
    </div>
  );
  return (
    <div className="page fm-page">
      {header}
      <Panel tone="velvet" padding="lg" className="fm-summary" aria-label="Your progress">
        <OnVelvet>
          <div className="fm-sum-grid">
            <div className="fm-sum-month">
              <p className="pp-eyebrow is-gold">Ends this month</p>
              <p className="fm-big num"><span data-testid="ends-this-month">{money100(month.left)}</span></p>
              <p className="fm-sum-help">{month.left > 0 ? `Use it before ${prettyDate(month.end, false)}.` : month.total > 0 ? 'You used all of it. Nice!' : 'Nothing runs out this month.'}</p>
            </div>
            <div className="fm-sum-year">
              <p className="fm-year-line">{left.used > 0 ? <>You’ve used <strong className="num">{usd(left.used)}</strong> of <strong className="num" data-testid="year-total">{usd(total)}</strong> this year</> : <>Your cards give you up to <strong className="num" data-testid="year-total">{usd(total)}</strong> of free money a year. Let’s start!</>}</p>
              <Progress percent={pct} showInfo={false} strokeLinecap="round" aria-label="Free money used this year" aria-valuetext={`${usd(left.used)} of ${usd(total)}`} />
              <p className="fm-pct">{pct}% used</p>
            </div>
            <div className="fm-sum-cal">
              <Button type="primary" size="large" icon={<CalendarPlus size={18} aria-hidden="true" />} onClick={download}>Add reminders to my calendar</Button>
              <PhoneReminders />
              <p className="fm-sum-help">Your phone will remind you a week before money runs out.</p>
            </div>
          </div>
        </OnVelvet>
      </Panel>

      {withMoney.length > 1 && (
        <ChipGroup label="Show free money from" value={only} onChange={setOnly} allLabel="All cards"
          options={withMoney.map(c => ({ value: c.id, label: shortName(c) }))} className="fm-filter" />
      )}

      <ChipGroup label="Show free money that comes" value={lane} onChange={setLane} allLabel="All kinds"
        options={LANES.filter(l => all.some(i => i.benefit.period === l.value))} className="fm-filter fm-lanes" />
      {only && <UsageBar cardId={only} className="fm-card-usage" />}

      {groups.map(g => {
        const sum = g.items.filter(i => !i.used).reduce((s, i) => s + i.benefit.valueUsd, 0);
        const soon = g.date === month.end;
        return (
          <Panel key={g.key} className={`fm-group${soon ? ' is-soon' : ''}`} title={g.label}
            extra={sum > 0 ? <Tag className={`fm-sum-tag${soon ? ' is-soon' : ''}`}>{money100(sum)} to use</Tag> : undefined}>
            <ol className="fm-list" aria-label={g.label}>
              {g.items.map(i => <Item key={keyOf(i)} i={i} groupDate={g.date} justDone={recent.has(keyOf(i))} onToggle={() => toggle(i)} />)}
            </ol>
          </Panel>
        );
      })}
      {open.length === 0 && inst.length === 0 && (
        <Panel padding="lg"><EmptyState art="gift" compact title="Nothing like this right now" role="status">Try another kind, or pick “All kinds”.</EmptyState></Panel>
      )}
      {open.length === 0 && inst.length > 0 && (
        <Panel padding="lg"><EmptyState art="done" compact title="You used everything for now. Great job!" role="status">New free money shows up here when it comes back.</EmptyState></Panel>
      )}
      {done.length > 0 && (
        <Collapse className="fm-done" expandIconPlacement="end" items={[{
          key: 'done',
          label: <span className="fm-done-label"><Check size={18} aria-hidden="true" />Done <span className="pp-muted">· {done.length} used, {money100(done.reduce((s, i) => s + i.benefit.valueUsd, 0))}</span></span>,
          children: <ol className="fm-list" aria-label="Done">{done.map(i => <Item key={keyOf(i)} i={i} onToggle={() => toggle(i)} />)}</ol>,
        }]} />
      )}
      <p className="pp-small pp-muted">Ticks start fresh when new free money arrives (for example, every month). <Link to="/calendar">See the reminders calendar</Link></p>
    </div>
  );
}
