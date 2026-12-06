import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { eventsInRange, type CalEvent } from '../lib/calendar';
import { useData } from '../lib/data';
import { addDays, addMonths, fmt, monthName, parseYMD, prettyDate } from '../lib/dates';
import { downloadText, usd } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { usePageTitle } from '../lib/usePageTitle';

const LEADS = [30, 14, 7, 3, 1, 0];

function MonthBlock({ year, month, events }: { year: number; month: number; events: CalEvent[] }) {
  const open = events.filter(e => !e.used).reduce((s, e) => s + e.benefit.valueUsd, 0);
  return (
    <section className="panel" aria-labelledby={`m-${year}-${month}`}>
      <div className="row"><h3 id={`m-${year}-${month}`} className="grow" style={{ margin: 0 }}>{monthName(month)} {year}</h3>{events.length > 0 && <span className="badge">{usd(open)} unused</span>}</div>
      {events.length === 0 ? <p className="muted small">Nothing expires this month.</p> : (
        <ul className="list">{events.map(e => (
          <li key={e.date + e.card.id + e.benefit.id} className="small">
            <span className="nowrap"><strong>{prettyDate(e.date, false)}</strong></span> · {e.benefit.name} <span className="muted">({e.card.name}, {usd(e.benefit.valueUsd)})</span>{' '}
            {e.used ? <span className="badge good">Used</span> : <span className="badge warn">Unused</span>}
          </li>))}
        </ul>
      )}
    </section>
  );
}

export default function CalendarPage() {
  usePageTitle('Calendar');
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const [view, setView] = useState<'quarter' | 'year'>('quarter');
  const [offset, setOffset] = useState(0); // quarters or years from now
  const [y0, m0] = parseYMD(today);
  const startMonth = view === 'quarter' ? Math.floor((m0 - 1) / 3) * 3 + 1 : 1;
  const start = addMonths(fmt(y0, startMonth, 1), view === 'quarter' ? offset * 3 : offset * 12);
  const span = view === 'quarter' ? 3 : 12;
  const end = addMonths(start, span);
  const events = useMemo(() => eventsInRange(cards, wallet, start, addDays(end, -1)), [cards, wallet, start, end]);
  const months = Array.from({ length: span }, (_, k) => parseYMD(addMonths(start, k)));
  const needDate = wallet.cardIds.some(id => cards.find(c => c.id === id)?.benefits.some(b => b.resetBasis === 'anniversary' && !wallet.openDates[id]));
  const leads = wallet.settings.leadDays;
  const toggleLead = (n: number) => actions.setSettings({ leadDays: leads.includes(n) ? leads.filter(x => x !== n) : [...leads, n] });
  const download = () => {
    const ev = benefitEvents(cards, wallet, today);
    downloadText('laabh-benefits.ics', buildIcs(ev, { leadDays: leads, now: new Date() }), 'text/calendar');
  };
  if (!wallet.cardIds.length) return <div className="stack"><h1>Calendar</h1><p className="notice">Add your cards to see what expires and when. <Link to="/wallet">Add cards</Link></p></div>;
  const title = view === 'quarter' ? `Q${Math.floor((parseYMD(start)[1] - 1) / 3) + 1} ${parseYMD(start)[0]}` : String(parseYMD(start)[0]);
  return (
    <div className="stack">
      <h1>Calendar</h1>
      <div className="row">
        <div className="tabs" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'quarter'} onClick={() => { setView('quarter'); setOffset(0); }}>Quarter</button>
          <button type="button" aria-pressed={view === 'year'} onClick={() => { setView('year'); setOffset(0); }}>Year</button>
        </div>
        <button className="btn secondary sm" type="button" onClick={() => setOffset(o => o - 1)} aria-label={`Previous ${view}`}>‹</button>
        <strong aria-live="polite">{title}</strong>
        <button className="btn secondary sm" type="button" onClick={() => setOffset(o => o + 1)} aria-label={`Next ${view}`}>›</button>
        {offset !== 0 && <button className="btn secondary sm" type="button" onClick={() => setOffset(0)}>Today</button>}
      </div>
      {needDate && <p className="notice small">Some anniversary-based credits aren’t shown because we don’t know the card open date. <Link to="/benefits">Add dates</Link></p>}
      <div className="month-grid">{months.map(([y, m]) => <MonthBlock key={`${y}-${m}`} year={y} month={m} events={events.filter(e => e.date.startsWith(`${y}-${String(m).padStart(2, '0')}`))} />)}</div>
      <section className="panel stack" aria-labelledby="ics-h">
        <h2 id="ics-h">Reminders in your own calendar</h2>
        <p className="small muted">Downloads a .ics file with a recurring all-day event on the last day of each reset period, plus alarms. Works with Apple, Google and Outlook calendars. Generated in your browser; nothing is uploaded.</p>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="small">Remind me this many days before the deadline</legend>
          <div className="chips" style={{ marginTop: 6 }}>{LEADS.map(n => <button key={n} type="button" className="chip" aria-pressed={leads.includes(n)} onClick={() => toggleLead(n)}>{n === 0 ? 'On the day' : `${n} day${n === 1 ? '' : 's'}`}</button>)}</div>
        </fieldset>
        <div><button type="button" className="btn" onClick={download}>Download .ics</button></div>
      </section>
    </div>
  );
}
