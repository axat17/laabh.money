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
import { Alert, Button, Segmented, Tag } from 'antd';
import { benefitIcon, IconTile } from '../ui/icons';
import { OnVelvet } from '../kit/OnVelvet';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';

const LEADS = [[30, '1 month before'], [14, '2 weeks before'], [7, '1 week before'], [3, '3 days before'], [1, '1 day before'], [0, 'On the last day']] as const;

function MonthBlock({ year, month, events, isNow }: { year: number; month: number; events: CalEvent[]; isNow: boolean }) {
  const open = events.filter(e => !e.used).reduce((s, e) => s + e.benefit.valueUsd, 0);
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  return (
    <Panel className={isNow ? 'cal-month is-now' : 'cal-month'} title={`${monthName(month)} ${year}`} padding="md"
      extra={open > 0 ? <Tag className={isNow ? 'is-gold' : undefined}><span data-testid={`month-open-${ym}`}>{money100(open)}</span> to use</Tag> : undefined}>
      {events.length === 0 ? <p className="pp-muted pp-small cal-empty">Nothing runs out this month.</p> : (
        <ul className="ui-list cal-list">{events.map(e => {
          const bi = benefitIcon(e.benefit.name);
          return (
            <li key={e.date + e.card.id + e.benefit.id} className={e.used ? 'ui-row is-used' : 'ui-row'}>
              <span className="ui-row-lead cal-date"><span className="cal-day num">{Number(e.date.slice(8))}</span><span className="cal-mon">{monthName(month)}</span></span>
              <span className="ui-row-main"><span className="ui-row-title">{moneyTitle(e.benefit)}</span><span className="ui-row-sub">{shortName(e.card)}</span></span>
              <span className="ui-row-trail">{e.used ? <Tag className="is-ok" icon={<Check size={14} aria-hidden="true" />}>Used</Tag> : <IconTile icon={bi.icon} tint={bi.tint} size={32} />}</span>
            </li>
          );
        })}</ul>
      )}
    </Panel>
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
  const download = () => downloadText('perkpilot-reminders.ics', buildIcs(benefitEvents(cards, wallet, today), { leadDays: leads, now: new Date(), calName: 'PerkPilot free money reminders' }), 'text/calendar');
  const header = <PageHeader title="Reminders calendar" what="See when your free money runs out, month by month. Then add reminders to your own calendar." />;
  if (!wallet.cardIds.length) return <div className="page">{header}<NoCardsYet /></div>;
  const [sy, sm] = parseYMD(start);
  const [ey, em] = parseYMD(addMonths(start, span - 1));
  const title = view === 'quarter' ? `${monthName(sm)} ${sy} – ${monthName(em)} ${ey}` : String(sy);
  return (
    <div className="page">
      {header}
      <Panel tone="velvet" padding="lg" className="cal-reminders" title="Add reminders to my calendar" description="Works with iPhone, Google and Outlook calendars. Your phone will remind you before free money runs out.">
        <OnVelvet>
          <div className="cal-rem-grid">
            <fieldset className="cal-leads">
              <legend className="pp-field-label">Remind me:</legend>
              <div className="pp-chips is-wrap">{LEADS.map(([n, l]) => <Button key={n} className="pp-chipbtn" aria-pressed={leads.includes(n)} onClick={() => toggleLead(n)}>{l}</Button>)}</div>
            </fieldset>
            <div><Button type="primary" size="large" icon={<CalendarPlus size={18} aria-hidden="true" />} onClick={download}>Add reminders to my calendar</Button></div>
          </div>
        </OnVelvet>
      </Panel>
      <div className="cal-bar">
        <Segmented aria-label="How much to show" value={view} onChange={v => { setView(v as 'quarter' | 'year'); setOffset(0); }} options={[{ value: 'quarter', label: 'Next 3 months' }, { value: 'year', label: 'Whole year' }]} />
        <div className="cal-nav">
          <Button shape="circle" aria-label="Earlier" icon={<ChevronLeft size={20} aria-hidden="true" />} onClick={() => setOffset(o => o - 1)} />
          <strong aria-live="polite" className="cal-range">{title}</strong>
          <Button shape="circle" aria-label="Later" icon={<ChevronRight size={20} aria-hidden="true" />} onClick={() => setOffset(o => o + 1)} />
          {offset !== 0 && <Button type="text" onClick={() => setOffset(0)}>Back to today</Button>}
        </div>
      </div>
      {needDate && <Alert type="info" showIcon title={<>Some free money comes once per card year. Tell us the month you got the card on the <Link to="/free-money">Free money</Link> page to see it here.</>} />}
      <div className="cal-grid">{months.map(([y, m]) => <MonthBlock key={`${y}-${m}`} year={y} month={m} isNow={y === y0 && m === m0}
        events={events.filter(e => e.date.startsWith(`${y}-${String(m).padStart(2, '0')}`))} />)}</div>
      <p className="pp-small pp-muted">Dates show the last day you can use the money.</p>
    </div>
  );
}
