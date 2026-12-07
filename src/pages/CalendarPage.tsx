import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { NoCardsYet } from '../components/ui';
import { eventsInRange, type CalEvent } from '../lib/calendar';
import { useData } from '../lib/data';
import { addDays, addMonths, fmt, monthName, parseYMD } from '../lib/dates';
import { downloadText } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { money100, moneyTitle, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { Button, IconButton } from '../ui/Button';
import { Callout } from '../ui/Callout';
import { Badge, FilterChip } from '../ui/Chip';
import { benefitIcon, IconTile } from '../ui/icons';
import { PageHeader } from '../ui/PageHeader';
import { SegmentedControl } from '../ui/Tabs';
import { Surface } from '../ui/Surface';

const LEADS = [[30, '1 month before'], [14, '2 weeks before'], [7, '1 week before'], [3, '3 days before'], [1, '1 day before'], [0, 'On the last day']] as const;

function MonthBlock({ year, month, events, isNow }: { year: number; month: number; events: CalEvent[]; isNow: boolean }) {
  const open = events.filter(e => !e.used).reduce((s, e) => s + e.benefit.valueUsd, 0);
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  return (
    <Surface className={isNow ? 'cal-month is-now' : 'cal-month'} title={`${monthName(month)} ${year}`} padding="md"
      action={open > 0 ? <Badge tone={isNow ? 'warning' : 'neutral'}><span data-testid={`month-open-${ym}`}>{money100(open)}</span> to use</Badge> : undefined}>
      {events.length === 0 ? <p className="muted small cal-empty">Nothing runs out this month.</p> : (
        <ul className="ui-list cal-list">{events.map(e => {
          const bi = benefitIcon(e.benefit.name);
          return (
            <li key={e.date + e.card.id + e.benefit.id} className={e.used ? 'ui-row is-used' : 'ui-row'}>
              <span className="ui-row-lead cal-date"><span className="cal-day num">{Number(e.date.slice(8))}</span><span className="cal-mon">{monthName(month)}</span></span>
              <span className="ui-row-main"><span className="ui-row-title">{moneyTitle(e.benefit)}</span><span className="ui-row-sub">{shortName(e.card)}</span></span>
              <span className="ui-row-trail">{e.used ? <Badge tone="success" icon={<Check />}>Used</Badge> : <IconTile icon={bi.icon} tint={bi.tint} size={32} />}</span>
            </li>
          );
        })}</ul>
      )}
    </Surface>
  );
}

export default function CalendarPage() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const [view, setView] = useState<'quarter' | 'year'>('quarter');
  const [offset, setOffset] = useState(0);
  const [y0, m0] = parseYMD(today);
  const start = view === 'quarter' ? addMonths(fmt(y0, m0, 1), offset * 3) : addMonths(fmt(y0, 1, 1), offset * 12);
  const span = view === 'quarter' ? 3 : 12;
  const end = addMonths(start, span);
  const events = useMemo(() => eventsInRange(cards, wallet, start, addDays(end, -1)).filter(e => e.benefit.valueUsd > 0), [cards, wallet, start, end]);
  const months = Array.from({ length: span }, (_, k) => parseYMD(addMonths(start, k)));
  const needDate = wallet.cardIds.some(id => cards.find(c => c.id === id)?.benefits.some(b => b.resetBasis === 'anniversary' && !wallet.openDates[id]));
  const leads = wallet.settings.leadDays;
  const toggleLead = (n: number) => actions.setSettings({ leadDays: leads.includes(n) ? leads.filter(x => x !== n) : [...leads, n] });
  const download = () => downloadText('laabh-reminders.ics', buildIcs(benefitEvents(cards, wallet, today), { leadDays: leads, now: new Date(), calName: 'Laabh free money reminders' }), 'text/calendar');
  const header = <PageHeader title="Reminders calendar" what="See when your free money runs out, month by month. Then add reminders to your own calendar." />;
  if (!wallet.cardIds.length) return <div className="page">{header}<NoCardsYet /></div>;
  const [sy, sm] = parseYMD(start);
  const [ey, em] = parseYMD(addMonths(start, span - 1));
  const title = view === 'quarter' ? `${monthName(sm)} ${sy} – ${monthName(em)} ${ey}` : String(sy);
  return (
    <div className="page">
      {header}
      <Surface className="cal-reminders" tone="hero" padding="lg" title="Add reminders to my calendar" description="Works with iPhone, Google and Outlook calendars. Your phone will remind you before free money runs out.">
        <div className="cal-rem-grid">
          <fieldset className="cal-leads">
            <legend className="field-label">Remind me:</legend>
            <div className="chips">{LEADS.map(([n, l]) => <FilterChip key={n} selected={leads.includes(n)} onClick={() => toggleLead(n)}>{l}</FilterChip>)}</div>
          </fieldset>
          <div><Button size="lg" icon={<CalendarPlus />} onClick={download}>Add reminders to my calendar</Button></div>
        </div>
      </Surface>
      <div className="cal-bar">
        <SegmentedControl label="How much to show" value={view} onChange={v => { setView(v); setOffset(0); }} options={[{ value: 'quarter', label: 'Next 3 months' }, { value: 'year', label: 'Whole year' }]} />
        <div className="cal-nav">
          <IconButton label="Earlier" icon={<ChevronLeft size={20} />} variant="outline" onClick={() => setOffset(o => o - 1)} />
          <strong aria-live="polite" className="cal-range">{title}</strong>
          <IconButton label="Later" icon={<ChevronRight size={20} />} variant="outline" onClick={() => setOffset(o => o + 1)} />
          {offset !== 0 && <Button variant="ghost" size="sm" onClick={() => setOffset(0)}>Back to today</Button>}
        </div>
      </div>
      {needDate && <Callout tone="info">Some free money comes once per card year. Tell us the month you got the card on the <Link to="/free-money">Free money</Link> page to see it here.</Callout>}
      <div className="cal-grid">{months.map(([y, m]) => <MonthBlock key={`${y}-${m}`} year={y} month={m} isNow={y === y0 && m === m0}
        events={events.filter(e => e.date.startsWith(`${y}-${String(m).padStart(2, '0')}`))} />)}</div>
      <p className="small muted">Dates show the last day you can use the money.</p>
    </div>
  );
}
