import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BadgeCheck, CalendarClock, ChevronRight, CreditCard, Gift, Info, Lightbulb, Lock, Plus, Sparkles, Trash2, UserRoundX } from 'lucide-react';
import { CardSearch, PopularCards, missingCardUrl } from '../components/CardChooser';
import { useOwnedCards, useValuationCtx } from '../components/ui';
import { buildInstances, moneyLeft, walletSummary } from '../lib/benefits';
import { useData } from '../lib/data';
import { diffDays, parseYMD, prettyDate } from '../lib/dates';
import { compareRates, rateFor } from '../lib/earn';
import { plural, usd } from '../lib/format';
import {
  CATEGORY_TILES, deadlineSentence, endsIn, greeting, money100, moneyTitle, nextDeadline, per100, shortName, thisMonthMoney, tipOfDay, upcomingDeadlines,
} from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { ButtonLink } from '../ui/Button';
import { CardArt } from '../ui/CardArt';
import { Badge } from '../ui/Chip';
import { EmptyState } from '../ui/EmptyState';
import { benefitIcon, categoryIcon, IconTile } from '../ui/icons';
import { Menu } from '../ui/Menu';
import { ProgressBar, ProgressRing } from '../ui/Progress';
import { Stat, Surface } from '../ui/Surface';
import { Timeline } from '../ui/Timeline';
import { useToast } from '../ui/Toast';

const longDate = (ymd: string) => { const [y, m, d] = parseYMD(ymd); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };

// ---------------------------------------------------------------- first visit
const STEPS = [
  { icon: CreditCard, title: 'Pick your cards' },
  { icon: Sparkles, title: 'See which card to use' },
  { icon: Gift, title: 'Get free-money reminders' },
] as const;
const HERO_CARDS = ['amex-gold', 'chase-sapphire-preferred', 'capital-one-venture-x'];

function FirstVisit() {
  const { wallet } = useWallet();
  const { cardById } = useData();
  const has = wallet.cardIds.length > 0;
  const fan = HERO_CARDS.map(cardById).filter((c): c is NonNullable<typeof c> => !!c);
  return (
    <div className="onboard">
      <section className="ob-hero" aria-labelledby="pitch">
        <div className="ob-copy">
          <h1 id="pitch" className="pitch">Tell us which credit cards you have. We’ll tell you which card to use, and remind you about free money your cards give you.</h1>
          <p className="pitch-sub">Free. No sign-up. Your info stays on your phone.</p>
          <ol className="ob-steps" aria-label="How it works">
            {STEPS.map((s, i) => {
              const state = i === 0 ? (has ? 'done' : 'current') : i === 1 && has ? 'current' : 'todo';
              return (
                <li key={s.title} className={`ob-step is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
                  <span className="ob-step-dot" aria-hidden="true">{state === 'done' ? <BadgeCheck size={18} /> : <s.icon size={18} />}</span>
                  <span className="ob-step-text"><span className="ob-step-n">Step {i + 1}</span>{s.title}</span>
                </li>
              );
            })}
          </ol>
          <div className="ob-search"><CardSearch /></div>
        </div>
        <div className="ob-fan" aria-hidden="true">
          {fan.map((c, i) => <div key={c.id} className={`fan-card f${i}`}><CardArt card={c} /></div>)}
        </div>
      </section>
      <PopularCards />
      <ul className="trust-row" aria-label="Good to know">
        <li><IconTile icon={BadgeCheck} tint="green" size={40} /><span><strong>Free</strong><span>No ads. Not part of any bank.</span></span></li>
        <li><IconTile icon={UserRoundX} tint="indigo" size={40} /><span><strong>No sign-up</strong><span>No account, no email.</span></span></li>
        <li><IconTile icon={Lock} tint="amber" size={40} /><span><strong>Stays on your device</strong><span>We never see your cards.</span></span></li>
      </ul>
      <p className="small center"><a href={missingCardUrl} target="_blank" rel="noopener noreferrer">Can’t find your card? Tell us</a></p>
      {has && (
        <div className="sticky-done"><ButtonLink to="/which-card" size="lg" iconRight={<ArrowRight />}>Done — show me my results</ButtonLink></div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- dashboard
const QUICK: CategoryId[] = ['groceries', 'dining', 'gas', 'online-shopping', 'flights', 'transit'];

function MonthHero({ inst, today }: { inst: ReturnType<typeof buildInstances>; today: string }) {
  const m = thisMonthMoney(inst, today);
  const next = nextDeadline(inst, today);
  const hasFree = inst.some(i => i.benefit.valueUsd > 0);
  let headline: React.ReactNode, sub: React.ReactNode;
  if (!hasFree) { headline = 'Your cards don’t give any free money — that’s OK'; sub = 'Use “Which card?” to get the most back when you shop.'; }
  else if (m.available === 0) { headline = 'None of your free money comes back every month'; sub = next ? 'Your free money comes once a year or a few times a year.' : 'All your free money is used for now. Nice!'; }
  else if (m.left === 0) { headline = `You used all ${money100(m.available)} this month. Nice!`; sub = 'More free money comes back next month.'; }
  else { headline = <>You have <span className="hero-amt num">{money100(m.left)}</span> free money to use this month</>; sub = m.used > 0 ? `You’ve used ${money100(m.used)} of ${money100(m.available)} so far.` : `It comes back every month — tick it off when you use it.`; }
  const nextMonth = (() => { const [y, mo] = parseYMD(today); return mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, '0')}-01`; })();
  return (
    <Surface className="hero-month" tone="hero" padding="lg" title={<span className="eyebrow-title">This month</span>} titleAs="h2">
      <div data-testid="month-money">
        <p className="hm-headline">{headline}</p>
        <p className="hm-sub">{sub}</p>
      </div>
      {m.available > 0 && (
        <div className="hm-meter">
          <ProgressRing value={m.used} max={m.available} label="Free money used this month" size={76} stroke={8} tone="success" valueText={`${money100(m.used)} of ${money100(m.available)} used`}>
            <span className="ring-big num">{Math.round((m.used / m.available) * 100)}%</span>
          </ProgressRing>
          <dl className="hm-legend">
            <div><dt>Used</dt><dd className="num">{money100(m.used)}</dd></div>
            <div><dt>Left</dt><dd className="num">{money100(m.left)}</dd></div>
            <div><dt>Comes back</dt><dd>{prettyDate(nextMonth, false)}</dd></div>
          </dl>
        </div>
      )}
      {next && (
        <p className={`hm-deadline${next.days <= 14 ? ' is-soon' : ''}`}>
          <CalendarClock size={18} aria-hidden="true" />
          <span><strong>{deadlineSentence(next)}</strong><span className="muted"> · {prettyDate(next.date, false)}</span></span>
        </p>
      )}
      <div className="hm-actions"><ButtonLink to="/free-money" size="lg" iconRight={<ArrowRight />}>See my free money</ButtonLink></div>
    </Surface>
  );
}

function Wallet() {
  const owned = useOwnedCards();
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const remove = (id: string, name: string) => {
    const before = wallet;
    actions.removeCard(id);
    toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
  };
  return (
    <section aria-labelledby="my-cards-h" className="wallet">
      <div className="section-title"><h2 id="my-cards-h">My cards</h2><Link to="/add">Add a card<ChevronRight size={16} aria-hidden="true" /></Link></div>
      <ul className="wallet-list" aria-label="My cards">
        {owned.map(c => (
          <li key={c.id} className="wallet-item art-hover">
            <Link to={`/card/${c.id}`} className="wi-link"><CardArt card={c} /><span className="wi-name">{shortName(c)}</span></Link>
            <span className="wi-row"><span className="wi-sub">{c.annualFeeUsd ? `${usd(c.annualFeeUsd)} a year` : 'No yearly fee'}</span>
              <Menu label={`More options for ${shortName(c)}`} items={[
                { label: 'See details', icon: <Info />, to: `/card/${c.id}` },
                { label: 'Remove', icon: <Trash2 />, tone: 'danger', onSelect: () => remove(c.id, shortName(c)) },
              ]} />
            </span>
          </li>
        ))}
        <li className="wallet-item wallet-add">
          <Link to="/add" className="wi-add"><span className="wi-add-icon" aria-hidden="true"><Plus size={22} /></span><span>Add another card</span></Link>
        </li>
      </ul>
    </section>
  );
}

function QuickAnswers({ today }: { today: string }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const rows = useMemo(() => QUICK.map(id => {
    const best = owned.map(c => rateFor(c, id, today, ctx)).sort((a, b) => compareRates(a, b, 'value'))[0];
    return { id, tile: CATEGORY_TILES.find(t => t.id === id)!, best };
  }), [owned, today, ctx]);
  return (
    <Surface className="quick" title="Which card should I use?" description="Dollars back for every $100 you spend." action={<Link to="/which-card">All<ChevronRight size={16} aria-hidden="true" /></Link>}>
      <ul className="quick-grid">
        {rows.map(({ id, tile, best }) => {
          const ci = categoryIcon(id);
          return (
            <li key={id}><Link to={`/which-card/${id}`} className="quick-tile">
              <IconTile icon={ci.icon} tint={ci.tint} size={40} />
              <span className="qt-text"><span className="qt-label">{tile.label}</span>
                {best && <span className="qt-answer">{shortName(best.card)}</span>}</span>
              {best && <span className="qt-amt num">{money100(per100(best))}</span>}
            </Link></li>
          );
        })}
      </ul>
    </Surface>
  );
}

function ComingUp({ inst, today }: { inst: ReturnType<typeof buildInstances>; today: string }) {
  const items = upcomingDeadlines(inst, today, 5);
  return (
    <Surface className="coming" title="Coming up" description="Free money that runs out soon." action={<Link to="/calendar">Calendar<ChevronRight size={16} aria-hidden="true" /></Link>}>
      {items.length ? (
        <Timeline label="Coming up" items={items.map(i => {
          const days = diffDays(today, i.endDate!);
          const bi = benefitIcon(i.benefit.name);
          return {
            id: i.usedKey!, tone: days <= 14 ? 'soon' as const : 'default' as const,
            icon: <IconTile icon={bi.icon} tint={bi.tint} size={40} />,
            when: `${prettyDate(i.endDate!, false)} · ${endsIn(days).replace(/^ends /, '')}`,
            title: moneyTitle(i.benefit), meta: `from your ${shortName(i.card)}`,
          };
        })} />
      ) : <EmptyState art="done" compact title="Nothing runs out soon">You’re all set for now.</EmptyState>}
    </Surface>
  );
}

function YearStats({ today }: { today: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const ml = useMemo(() => moneyLeft(cards, wallet, today), [cards, wallet, today]);
  const fees = useMemo(() => walletSummary(cards, wallet.cardIds).totalFees, [cards, wallet.cardIds]);
  const total = ml.used + ml.remaining;
  return (
    <Surface className="year" title={`${today.slice(0, 4)} so far`}>
      <div className="year-stats">
        <Stat inline label="Used this year" value={usd(ml.used)} />
        <Stat inline label="Still to use this year" value={usd(ml.remaining)} />
        <Stat inline label="Yearly fees" value={usd(fees)} helper={fees ? 'For all your cards together' : undefined} />
      </div>
      {total > 0 && <p className="year-cap small muted">{Math.round((ml.used / total) * 100)}% of this year’s free money used</p>}
      {total > 0 && <ProgressBar value={ml.used} max={total} label="Free money used this year" valueText={`${usd(ml.used)} of ${usd(total)}`} />}
    </Surface>
  );
}

function Dashboard() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const owned = useOwnedCards();
  const today = useToday();
  const inst = useMemo(() => buildInstances(cards, wallet, today), [cards, wallet, today]);
  const tip = tipOfDay(inst, today);
  return (
    <div className="dash">
      <header className="page-intro dash-head">
        <p className="eyebrow">{greeting(new Date().getHours())} · {longDate(today)}</p>
        <h1>You have {plural(owned.length, 'card')}.</h1>
        <p className="what">Here’s your free money, and the best card for what you buy.</p>
      </header>
      <div className="dash-grid">
        <MonthHero inst={inst} today={today} />
        <QuickAnswers today={today} />
        <Wallet />
        <ComingUp inst={inst} today={today} />
        <div className="dash-side">
          <YearStats today={today} />
          {tip && (
            <Surface tone="brand" className="tip-card" as="aside" aria-label="Tip of the day">
              <IconTile icon={Lightbulb} tint="amber" size={40} />
              <p><strong>Tip of the day</strong><span>{tip}</span></p>
            </Surface>
          )}
          {!tip && <Badge tone="success" icon={<BadgeCheck />}>Nothing to tick off right now</Badge>}
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  usePageTitle();
  const { wallet } = useWallet();
  // Someone who arrives with no cards stays on the picker until they tap "Done".
  const [onboarding] = useState(() => wallet.cardIds.length === 0);
  const loaded = !!(useLocation().state as { loaded?: number } | null)?.loaded; // cards just came from a secret link
  return wallet.cardIds.length && (!onboarding || loaded) ? <Dashboard /> : <FirstVisit />;
}
