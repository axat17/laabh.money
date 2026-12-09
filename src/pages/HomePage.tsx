import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button, Dropdown, Progress, Statistic, Steps, Timeline } from 'antd';
import { ArrowRight, BadgeCheck, CalendarClock, ChevronRight, CreditCard, Ellipsis, Gift, Info, Lightbulb, Lock, Plus, Sparkles, Trash2, UserRoundX } from 'lucide-react';
import { CardSearch, PopularCards } from '../components/CardChooser';
import { TellUs } from '../components/Feedback';
import { useOwnedCards, useValuationCtx } from '../components/ui';
import { buildInstances, moneyLeft, walletSummary } from '../lib/benefits';
import { useData } from '../lib/data';
import { diffDays, parseYMD, prettyDate } from '../lib/dates';
import { compareRates, rateFor } from '../lib/earn';
import { plural, usd } from '../lib/format';
import {
  CATEGORY_TILES, deadlineSentence, endsIn, endsThisMonth, greeting, money100, moneyTitle, nextDeadline, per100, shortName, tipOfDay, upcomingDeadlines,
} from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { CardArt } from '../ui/CardArt';
import { benefitIcon, categoryIcon, IconTile } from '../ui/icons';
import { EmptyState } from '../kit/EmptyState';
import { LinkButton } from '../kit/LinkButton';
import { MoneyRing } from '../kit/MoneyRing';
import { OnVelvet } from '../kit/OnVelvet';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';
import { useToast } from '../kit/toast';

const longDate = (ymd: string) => { const [y, m, d] = parseYMD(ymd); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };

// ---------------------------------------------------------------- first visit
const HERO_CARDS = ['amex-platinum', 'chase-sapphire-reserve', 'amex-gold'];

function FirstVisit() {
  const { wallet } = useWallet();
  const { cardById } = useData();
  const has = wallet.cardIds.length > 0;
  const fan = HERO_CARDS.map(cardById).filter((c): c is NonNullable<typeof c> => !!c);
  return (
    <div className="onboard">
      <Panel tone="velvet" padding="lg" className="ob-hero" aria-labelledby="pitch">
        <OnVelvet>
          <div className="ob-copy">
            <p className="pp-eyebrow is-gold">Your cards, flown right</p>
            <h1 id="pitch" className="pitch">Tell us which credit cards you have. We’ll tell you which card to use, and remind you about free money your cards give you.</h1>
            <p className="pitch-sub pp-what">Free. No sign-up. Your info stays on your phone.</p>
            <div className="ob-search"><CardSearch /></div>
            <Steps className="ob-steps" size="small" current={has ? 1 : 0} aria-label="How it works" responsive={false}
              items={[{ title: 'Pick your cards', icon: <CreditCard size={18} strokeWidth={1.6} aria-hidden="true" /> },
                { title: 'See which card to use', icon: <Sparkles size={18} strokeWidth={1.6} aria-hidden="true" /> },
                { title: 'Get free-money reminders', icon: <Gift size={18} strokeWidth={1.6} aria-hidden="true" /> }]} />
          </div>
        </OnVelvet>
        <div className="ob-fan" aria-hidden="true">
          {fan.map((c, i) => <div key={c.id} className={`fan-card f${i}`}><CardArt card={c} /></div>)}
        </div>
      </Panel>
      <Panel padding="lg" className="ob-popular"><PopularCards /></Panel>
      <ul className="trust-row" aria-label="Good to know">
        <li><span className="trust-icon" aria-hidden="true"><BadgeCheck size={22} strokeWidth={1.5} /></span><span><strong>Free</strong><span>No ads. Not part of any bank.</span></span></li>
        <li><span className="trust-icon" aria-hidden="true"><UserRoundX size={22} strokeWidth={1.5} /></span><span><strong>No sign-up</strong><span>No account, no email needed.</span></span></li>
        <li><span className="trust-icon" aria-hidden="true"><Lock size={22} strokeWidth={1.5} /></span><span><strong>Stays on your device</strong><span>We never see your cards.</span></span></li>
      </ul>
      <TellUs kind="missing-card" context="first visit" className="ob-tellus">Can’t find your card? Tell us</TellUs>
      {has && (
        <div className="sticky-done"><LinkButton to="/which-card" type="primary" size="large" className="done-btn" icon={<ArrowRight size={18} aria-hidden="true" />} iconPlacement="end">Done — show me my results</LinkButton></div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- dashboard
const QUICK: CategoryId[] = ['groceries', 'dining', 'gas', 'online-shopping', 'flights', 'transit'];
type Inst = ReturnType<typeof buildInstances>;

function MonthHero({ inst, today }: { inst: Inst; today: string }) {
  // Same definition and number as the first group on Free money ("Use before Dec 31 · ends this month").
  const m = endsThisMonth(inst, today);
  const next = nextDeadline(inst, today);
  const hasFree = inst.some(i => i.benefit.valueUsd > 0);
  let headline: React.ReactNode, sub: React.ReactNode;
  if (!hasFree) { headline = 'Your cards don’t give any free money — that’s OK'; sub = 'Use “Which card?” to get the most back when you shop.'; }
  else if (m.total === 0) { headline = 'No free money ends this month'; sub = next ? 'Your next free money runs out later — see below.' : 'All your free money is used for now. Nice!'; }
  else if (m.left === 0) { headline = `You used all ${money100(m.total)} that ends this month. Nice!`; sub = 'More free money comes back soon.'; }
  else { headline = <>You have <span className="hero-amt num">{money100(m.left)}</span> of free money that ends this month</>; sub = m.used > 0 ? `You’ve used ${money100(m.used)} of ${money100(m.total)} so far.` : `Use it before ${prettyDate(m.end, false)} — tick it off when you do.`; }
  return (
    <Panel tone="velvet" padding="lg" className="hero-month" title={<span className="pp-eyebrow is-gold">This month</span>} aria-label="This month">
      <OnVelvet>
        <div className="hm-grid">
          <div data-testid="month-money" className="hm-text">
            <p className="hm-headline">{headline}</p>
            <p className="hm-sub">{sub}</p>
          </div>
          {m.total > 0 && (
            <MoneyRing value={m.used} max={m.total} onDark size={120} label="Free money that ends this month, used" valueText={`${money100(m.used)} of ${money100(m.total)} used`}>
              <span className="ring-big num">{Math.round((m.used / m.total) * 100)}%</span><span className="ring-small">used</span>
            </MoneyRing>
          )}
        </div>
        {m.total > 0 && (
          <dl className="hm-legend">
            <div><dt>Used</dt><dd className="num">{money100(m.used)}</dd></div>
            <div><dt>Ends this month</dt><dd className="num" data-testid="home-ends-this-month">{money100(m.left)}</dd></div>
            <div><dt>Last day</dt><dd>{prettyDate(m.end, false)}</dd></div>
          </dl>
        )}
        {next && (
          <p className={`hm-deadline${next.days <= 14 ? ' is-soon' : ''}`}>
            <CalendarClock size={18} strokeWidth={1.6} aria-hidden="true" />
            <span><strong>{deadlineSentence(next)}</strong><span className="hm-date"> · {prettyDate(next.date, false)}</span></span>
            <span className="hm-count" aria-hidden="true"><span className="num">{Math.max(0, next.days)}</span>{next.days === 1 ? 'day' : 'days'}</span>
          </p>
        )}
        <div className="hm-actions"><LinkButton to="/free-money" type="primary" size="large" icon={<ArrowRight size={18} aria-hidden="true" />} iconPlacement="end">See my free money</LinkButton></div>
      </OnVelvet>
    </Panel>
  );
}

function WalletRow() {
  const owned = useOwnedCards();
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const remove = (id: string, name: string) => {
    const before = wallet;
    actions.removeCard(id);
    toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
  };
  return (
    <Panel title="My cards" description="Tap a card to see what it gives you." className="wallet" extra={<Link to="/add" className="pp-more-link">Add a card<ChevronRight size={16} aria-hidden="true" /></Link>}>
      <ul className="wallet-list" aria-label="My cards">
        {owned.map(c => (
          <li key={c.id} className="wallet-item">
            <Link to={`/card/${c.id}`} className="wi-link"><CardArt card={c} /><span className="wi-name">{shortName(c)}</span></Link>
            <span className="wi-row"><span className="wi-sub">{c.annualFeeUsd ? `${usd(c.annualFeeUsd)} a year` : 'No yearly fee'}</span>
              <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: [
                { key: 'see', label: <Link to={`/card/${c.id}`}>See details</Link>, icon: <Info size={16} aria-hidden="true" /> },
                { key: 'remove', label: 'Remove', danger: true, icon: <Trash2 size={16} aria-hidden="true" />, onClick: () => remove(c.id, shortName(c)) },
              ] }}>
                <Button type="text" shape="circle" className="pp-iconbtn" aria-label={`More options for ${shortName(c)}`} icon={<Ellipsis size={20} aria-hidden="true" />} />
              </Dropdown>
            </span>
          </li>
        ))}
        <li className="wallet-item wallet-add">
          <Link to="/add" className="wi-add"><span className="wi-add-icon" aria-hidden="true"><Plus size={22} strokeWidth={1.5} /></span><span>Add another card</span></Link>
        </li>
      </ul>
    </Panel>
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
    <Panel className="quick" title="Which card should I use?" description="Dollars back for every $100 you spend." extra={<Link to="/which-card" className="pp-more-link">All<ChevronRight size={16} aria-hidden="true" /></Link>}>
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
    </Panel>
  );
}

function ComingUp({ inst, today }: { inst: Inst; today: string }) {
  const items = upcomingDeadlines(inst, today, 5);
  return (
    <Panel className="coming" title="Coming up" description="Free money that runs out soon." extra={<Link to="/calendar" className="pp-more-link">Calendar<ChevronRight size={16} aria-hidden="true" /></Link>}>
      {items.length ? (
        <Timeline className="pp-timeline" items={items.map(i => {
          const days = diffDays(today, i.endDate!);
          const bi = benefitIcon(i.benefit.name);
          return {
            key: i.usedKey!,
            icon: <IconTile icon={bi.icon} tint={bi.tint} size={32} />,
            content: (
              <div className={`tl-item${days <= 14 ? ' is-soon' : ''}`}>
                <p className="tl-when">{prettyDate(i.endDate!, false)} · {endsIn(days).replace(/^ends /, '')}</p>
                <p className="tl-title">{moneyTitle(i.benefit)}</p>
                <p className="tl-meta">from your {shortName(i.card)}</p>
              </div>
            ),
          };
        })} />
      ) : <EmptyState art="done" compact title="Nothing runs out soon">You’re all set for now.</EmptyState>}
    </Panel>
  );
}

function YearStats({ today }: { today: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const ml = useMemo(() => moneyLeft(cards, wallet, today), [cards, wallet, today]);
  const fees = useMemo(() => walletSummary(cards, wallet.cardIds).totalFees, [cards, wallet.cardIds]);
  const total = ml.used + ml.remaining;
  const pct = total > 0 ? Math.round((ml.used / total) * 100) : 0;
  return (
    <Panel className="year" title={`${today.slice(0, 4)} so far`}>
      <div className="year-stats">
        <Statistic title="Used this year" value={usd(ml.used)} />
        <Statistic title="Still to use this year" value={usd(ml.remaining)} />
        <Statistic title="Yearly fees" value={usd(fees)} />
      </div>
      {total > 0 && (
        <div className="year-bar">
          <p className="pp-small pp-muted">{pct}% of this year’s free money used</p>
          <Progress percent={pct} showInfo={false} strokeLinecap="round" aria-label="Free money used this year" aria-valuetext={`${usd(ml.used)} of ${usd(total)}`} />
        </div>
      )}
    </Panel>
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
      <PageHeader className="dash-head" docTitle={false} eyebrow={<>{greeting(new Date().getHours())} · {longDate(today)}</>}
        title={`You have ${plural(owned.length, 'card')}.`} what="Here’s your free money, and the best card for what you buy." />
      <div className="dash-grid">
        <MonthHero inst={inst} today={today} />
        <QuickAnswers today={today} />
        <WalletRow />
        <ComingUp inst={inst} today={today} />
        <div className="dash-side">
          <YearStats today={today} />
          {tip
            ? <Panel tone="gold" as="aside" className="tip-card" aria-label="Tip of the day"><Lightbulb size={22} strokeWidth={1.5} aria-hidden="true" /><p><strong>Tip of the day</strong><span>{tip}</span></p></Panel>
            : <p className="pp-badge is-ok"><BadgeCheck size={16} aria-hidden="true" />Nothing to tick off right now</p>}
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
