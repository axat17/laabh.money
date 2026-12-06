import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { buildInstances, moneyLeft, type BenefitInstance } from '../lib/benefits';
import { useData } from '../lib/data';
import { prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { PERIOD_LABEL, PERIOD_ORDER } from '../lib/periods';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { usePageTitle } from '../lib/usePageTitle';

function Item({ i, onToggle }: { i: BenefitInstance; onToggle: () => void }) {
  const { benefit: b, card } = i;
  const when = b.period === 'onetime'
    ? (b.expiresOn ? `Expires ${prettyDate(b.expiresOn)}` : 'One-time credit')
    : i.endDate ? `${i.expired ? 'Expired' : 'Use by'} ${prettyDate(i.endDate)}` : '';
  return (
    <li>
      <div className={`benefit${i.used ? ' done' : ''}`}>
        <input type="checkbox" checked={i.used} disabled={!i.usedKey || i.expired} onChange={onToggle}
          aria-label={`Used: ${b.name} on ${card.name}${i.window ? ` (${i.window.key})` : ''}`} />
        <div className="grow">
          <div className="bn"><strong>{b.name}</strong> <span className="muted">· {card.name}</span></div>
          <div className="small muted">{b.description}</div>
          {b.howToUse && <div className="small">How: {b.howToUse}</div>}
          <div className="row" style={{ gap: 6, marginTop: 4 }}>
            {when && <span className="small muted">{when}{i.daysLeft !== null && !i.expired && b.period !== 'onetime' ? ` · ${i.daysLeft} day${i.daysLeft === 1 ? '' : 's'} left` : ''}</span>}
            {i.expiringSoon && !i.used && <span className="badge warn">Expiring soon</span>}
            {b.enrollmentRequired && <span className="badge">Enrollment required</span>}
            {i.used && <span className="badge good">Used</span>}
          </div>
        </div>
        <div className="nowrap"><strong>{usd(b.valueUsd)}</strong></div>
      </div>
    </li>
  );
}

export default function BenefitsPage() {
  usePageTitle('Benefits tracker');
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const [hideUsed, setHideUsed] = useState(false);
  const instances = useMemo(() => buildInstances(cards, wallet, today), [cards, wallet, today]);
  const left = moneyLeft(cards, wallet, today);
  const needDate = [...new Map(instances.filter(i => i.needsOpenDate).map(i => [i.card.id, i.card])).values()];

  if (!wallet.cardIds.length) return <div className="stack"><h1>Benefits tracker</h1><p className="notice">Add your cards first, then every credit and perk shows up here. <Link to="/wallet">Add cards</Link></p></div>;
  const tracked = instances.filter(i => !i.needsOpenDate && !i.expired);
  const groups = PERIOD_ORDER.map(p => ({ p, items: tracked.filter(i => i.benefit.period === p) })).filter(g => g.items.length);
  return (
    <div className="stack">
      <h1>Benefits tracker</h1>
      <div className="stats">
        <div className="stat hl"><div className="n">{usd(left.remaining)}</div><div className="l">left on the table in {today.slice(0, 4)} (still claimable)</div></div>
        <div className="stat"><div className="n">{usd(left.missed)}</div><div className="l">already missed</div></div>
        <div className="stat"><div className="n">{usd(left.used)}</div><div className="l">claimed</div></div>
      </div>
      {needDate.length > 0 && (
        <section className="panel stack" aria-labelledby="need-h">
          <h2 id="need-h">Add card open dates to track anniversary credits{left.pendingOpenDate ? ` (~${usd(left.pendingOpenDate)}/yr)` : ''}</h2>
          {needDate.map(c => (
            <div className="row" key={c.id}><label htmlFor={`o-${c.id}`} className="grow">{c.name}: date opened</label>
              <input id={`o-${c.id}`} type="date" value={wallet.openDates[c.id] ?? ''} onChange={e => actions.setOpenDate(c.id, e.target.value || null)} /></div>
          ))}
        </section>
      )}
      <label className="row" style={{ gap: 8, flexWrap: "nowrap" }}><input type="checkbox" checked={hideUsed} onChange={e => setHideUsed(e.target.checked)} /> Hide benefits I’ve already used this period</label>
      {groups.length === 0 && <p className="muted">None of your cards have tracked credits.</p>}
      {groups.map(({ p, items }) => {
        const shown = hideUsed ? items.filter(i => !i.used) : items;
        const remaining = items.filter(i => !i.used).reduce((s, i) => s + i.benefit.valueUsd, 0);
        return (
          <section key={p} className="panel" aria-labelledby={`g-${p}`}>
            <div className="row"><h2 id={`g-${p}`} className="grow" style={{ margin: 0 }}>{PERIOD_LABEL[p]}</h2>
              <span className="badge">{usd(remaining)} remaining this period</span></div>
            <ul className="list">{shown.map(i => <Item key={`${i.card.id}-${i.benefit.id}`} i={i} onToggle={() => i.usedKey && actions.toggleUsed(i.usedKey)} />)}</ul>
            {shown.length === 0 && <p className="muted small">All used. Nice.</p>}
          </section>
        );
      })}
      <p className="small muted">“Used” marks are per period: a monthly credit marked in December resets for January. Marks are stored only in your browser.</p>
    </div>
  );
}
