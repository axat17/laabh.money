import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CardArt } from '../components/CardArt';
import { CardChooser } from '../components/CardChooser';
import { useToast } from '../components/Toast';
import { useOwnedCards } from '../components/ui';
import { buildInstances } from '../lib/benefits';
import { useData } from '../lib/data';
import { prettyDate } from '../lib/dates';
import { plural, usd } from '../lib/format';
import { freeMoneyNow, shortName, tipOfDay } from '../lib/plain';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';

const STEPS = [['🃏', 'Pick your cards'], ['🛒', 'See which card to use'], ['🎁', 'Get free-money reminders']] as const;

function FirstVisit() {
  const { wallet } = useWallet();
  return (
    <div className="stack">
      <section aria-labelledby="pitch">
        <h1 id="pitch" className="pitch">Tell us which credit cards you have. We’ll tell you which card to use, and remind you about free money your cards give you.</h1>
        <p className="pitch-sub">Free. No sign-up. Your info stays on your phone.</p>
      </section>
      <ol className="steps" aria-label="How it works">
        {STEPS.map(([e, t], i) => <li key={t}><span className="st-emoji" aria-hidden="true">{e}</span><span><span className="st-n">Step {i + 1}</span>{t}</span></li>)}
      </ol>
      <CardChooser />
      {wallet.cardIds.length > 0 && (
        <div className="sticky-done"><Link className="btn big" to="/which-card">Done — show me my results →</Link></div>
      )}
    </div>
  );
}

function Returning() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const owned = useOwnedCards();
  const today = useToday();
  const toast = useToast();
  const inst = useMemo(() => buildInstances(cards, wallet, today), [cards, wallet, today]);
  const now = freeMoneyNow(inst, today);
  const tip = tipOfDay(inst, today);
  const hasFree = inst.some(i => i.benefit.valueUsd > 0);
  const remove = (id: string, name: string) => {
    const before = wallet;
    actions.removeCard(id);
    toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
  };
  return (
    <div className="stack">
      <header className="page-intro">
        <h1>You have {plural(owned.length, 'card')}.</h1>
        <p className="what">Here are your cards. Tap one to see what it gives you.</p>
      </header>
      <ul className="my-cards" aria-label="My cards">
        {owned.map(c => (
          <li key={c.id}>
            <Link to={`/card/${c.id}`}><CardArt card={c} /><span className="mc-name">{shortName(c)}</span></Link>
            <button type="button" className="rm" aria-label={`Remove ${c.name}`} onClick={() => remove(c.id, shortName(c))}>✕</button>
          </li>
        ))}
      </ul>
      <div className="tiles">
        <Link className="tile" to="/which-card"><span className="tile-emoji" aria-hidden="true">🛒</span><span>Which card should I use?<span className="tile-sub">Tap what you’re buying</span></span></Link>
        <Link className="tile warm" to="/free-money"><span className="tile-emoji" aria-hidden="true">🎁</span>
          {now.amount > 0
            ? <span>You have {usd(now.amount)} free money to use {now.thisMonth ? 'this month' : `before ${prettyDate(now.by!, false)}`}<span className="tile-sub">Tick it off when you use it</span></span>
            : hasFree ? <span>Free money: all done for now 🎉<span className="tile-sub">See what’s coming next</span></span>
              : <span>Free money<span className="tile-sub">Your cards don’t give any — that’s OK</span></span>}
        </Link>
      </div>
      {tip && <div className="panel tip"><span className="tip-emoji" aria-hidden="true">💡</span><p style={{ margin: 0 }}><strong>Tip of the day: </strong>{tip}</p></div>}
      <div><Link className="btn secondary" to="/add">+ Add another card</Link></div>
    </div>
  );
}

export default function HomePage() {
  usePageTitle();
  const { wallet } = useWallet();
  // Someone who arrives with no cards stays on the picker until they tap "Done".
  const [onboarding] = useState(() => wallet.cardIds.length === 0);
  const loaded = !!(useLocation().state as { loaded?: number } | null)?.loaded; // cards just came from a secret link
  return wallet.cardIds.length && (!onboarding || loaded) ? <Returning /> : <FirstVisit />;
}
