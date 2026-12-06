import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { NoCardsYet, PageIntro } from '../components/ui';
import { eventsInRange, type CalEvent } from '../lib/calendar';
import { useData } from '../lib/data';
import { addDays, addMonths, fmt, monthName, parseYMD, prettyDate } from '../lib/dates';
import { downloadText, usd } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { moneyTitle, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';

const LEADS = [[30, '1 month before'], [14, '2 weeks before'], [7, '1 week before'], [3, '3 days before'], [1, '1 day before'], [0, 'On the last day']] as const;

function MonthBlock({ year, month, events }: { year: number; month: number; events: CalEvent[] }) {
  const open = events.filter(e => !e.used).reduce((s, e) => s + e.benefit.valueUsd, 0);
  return (
    <section className="panel" aria-labelledby={`m-${year}-${month}`}>
      <div className="row"><h2 id={`m-${year}-${month}`} className="grow" style={{ margin: 0, fontSize: '1.15rem' }}>{monthName(month)} {year}</h2>{open > 0 && <span className="badge warn">{usd(open)} to use</span>}</div>
      {events.length === 0 ? <p className="muted small" style={{ margin: '8px 0 0' }}>Nothing runs out this month.</p> : (
        <ul className="list">{events.map(e => (
          <li key={e.date + e.card.id + e.benefit.id}>
            <strong>{prettyDate(e.date, false)}:</strong> {moneyTitle(e.benefit)} <span className="muted">({shortName(e.card)})</span>{' '}
            {e.used ? <span className="badge good">Used ✓</span> : <span className="badge">Not used yet</span>}
          </li>))}
        </ul>
      )}
    </section>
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
  const intro = <PageIntro emoji="📅" title="Reminders calendar" what="See when your free money runs out, month by month. Then add reminders to your own calendar." />;
  if (!wallet.cardIds.length) return <div className="stack">{intro}<NoCardsYet /></div>;
  const [sy, sm] = parseYMD(start);
  const [ey, em] = parseYMD(addMonths(start, span - 1));
  const title = view === 'quarter' ? `${monthName(sm)} ${sy} – ${monthName(em)} ${ey}` : String(sy);
  return (
    <div className="stack">
      {intro}
      <div className="row">
        <div className="tabs" role="group" aria-label="How much to show">
          <button type="button" aria-pressed={view === 'quarter'} onClick={() => { setView('quarter'); setOffset(0); }}>Next 3 months</button>
          <button type="button" aria-pressed={view === 'year'} onClick={() => { setView('year'); setOffset(0); }}>Whole year</button>
        </div>
      </div>
      <div className="row">
        <button className="btn secondary sm" type="button" onClick={() => setOffset(o => o - 1)} aria-label="Earlier">‹ Earlier</button>
        <strong aria-live="polite">{title}</strong>
        <button className="btn secondary sm" type="button" onClick={() => setOffset(o => o + 1)} aria-label="Later">Later ›</button>
        {offset !== 0 && <button className="btn ghost sm" type="button" onClick={() => setOffset(0)}>Back to today</button>}
      </div>
      {needDate && <p className="note">Some free money comes once per card year. Tell us the month you got the card on the <Link to="/free-money">Free money</Link> page to see it here.</p>}
      <div className="month-grid">{months.map(([y, m]) => <MonthBlock key={`${y}-${m}`} year={y} month={m} events={events.filter(e => e.date.startsWith(`${y}-${String(m).padStart(2, '0')}`))} />)}</div>
      <section className="panel stack" aria-labelledby="ics-h">
        <h2 id="ics-h">Add reminders to my calendar</h2>
        <p className="muted" style={{ margin: 0 }}>Works with iPhone, Google and Outlook calendars. Your phone will remind you before free money runs out.</p>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 700 }}>Remind me:</legend>
          <div className="chips" style={{ marginTop: 8 }}>{LEADS.map(([n, l]) => <button key={n} type="button" className="chip" aria-pressed={leads.includes(n)} onClick={() => toggleLead(n)}>{l}</button>)}</div>
        </fieldset>
        <div><button type="button" className="btn big" onClick={download}>📅 Add reminders to my calendar</button></div>
      </section>
    </div>
  );
}
