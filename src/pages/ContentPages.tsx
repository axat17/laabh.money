import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, FileText, HelpCircle, Info, Lock, Sigma, type LucideIcon } from 'lucide-react';
import { STALE_DAYS } from '../config';
import { Accordion } from '../ui/Disclosure';
import { Callout } from '../ui/Callout';
import { IconTile, type Tint } from '../ui/icons';
import { PageHeader } from '../kit/PageHeader';
import { Panel as Surface } from '../kit/Panel';

const PAGES: { to: string; label: string; icon: LucideIcon; tint: Tint }[] = [
  { to: '/about', label: 'How PerkPilot works', icon: Info, tint: 'indigo' },
  { to: '/faq', label: 'Questions people ask', icon: HelpCircle, tint: 'sky' },
  { to: '/privacy', label: 'Your privacy', icon: Lock, tint: 'green' },
  { to: '/methodology', label: 'How we pick the best card', icon: Sigma, tint: 'violet' },
  { to: '/terms', label: 'Terms of use', icon: FileText, tint: 'slate' },
  { to: '/disclaimer', label: 'The small print', icon: FileText, tint: 'slate' },
];

function Page({ title, what, children }: { title: string; what: string; children: React.ReactNode }) {
  const here = PAGES.find(p => p.to === useLocation().pathname);
  return (
    <div className="page content-page">
      <PageHeader title={title} what={what} lead={here && <IconTile icon={here.icon} tint={here.tint} size={56} />} />
      <div className="split content-split">
        <Surface as="article" padding="lg" className="prose">{children}</Surface>
        <MoreLinks />
        </div>
    </div>
  );
}
function MoreLinks() {
  const { pathname } = useLocation();
  return (
    <Surface as="nav" padding="none" aria-label="More about PerkPilot" className="content-nav">
      <ul className="ui-list is-nav">
        {PAGES.filter(p => p.to !== pathname).map(p => (
          <li key={p.to}><Link to={p.to} className="ui-row"><span className="ui-row-lead"><IconTile icon={p.icon} tint={p.tint} size={32} /></span>
            <span className="ui-row-main ui-row-title">{p.label}</span><ChevronRight size={18} aria-hidden="true" className="ui-row-chev" /></Link></li>
        ))}
      </ul>
    </Surface>
  );
}

export function AboutPage() {
  return (
    <Page title="How PerkPilot works" what="PerkPilot helps you get more from the credit cards you already have. It’s free.">
      <ol>
        <li><strong>Pick your cards.</strong> Tap the cards you have. They’re saved on your phone.</li>
        <li><strong>See which card to use.</strong> Tap what you’re buying, like groceries or gas. We show which of your cards pays you back the most.</li>
        <li><strong>Use your free money.</strong> Many cards give free money for things like Uber or food. We show it, and you tick it off when you use it.</li>
        <li><strong>Get reminders.</strong> Add reminders to your phone’s calendar so free money doesn’t run out.</li>
      </ol>
      <h2>Our promises</h2>
      <ul>
        <li>Free. No ads. No sign-up.</li>
        <li>No bank pays us. We don’t earn money when you get a card.</li>
        <li>Your cards stay on your phone. We never see them.</li>
        <li>We show where every number came from and when we last checked it.</li>
      </ul>
      <p>We only cover US credit cards for now.</p>
    </Page>
  );
}

export function PrivacyPage() {
  return (
    <Page title="Your privacy" what="Short answer: your cards never leave your phone.">
      <ul>
        <li><strong>No account.</strong> There’s nothing to sign up for. We have no place to keep your info.</li>
        <li><strong>Saved on this device.</strong> The cards you pick and the things you tick off are saved in this browser only.</li>
        <li><strong>No tracking.</strong> No ads, no cookies, no spying.</li>
        <li><strong>Your secret link</strong> has your cards inside it. Anyone with the link can see which cards you have, so only send it to yourself or people you trust.</li>
        <li><strong>If you clear your browser, your cards are gone.</strong> <Link to="/backup">Save a backup</Link> to be safe.</li>
        <li><strong>Calendar reminders</strong> are made right on your phone. Nothing is sent to us.</li>
      </ul>
      <Callout tone="warning">We will <strong>never</strong> ask for your card number, bank login or password. Never type them here.</Callout>
    </Page>
  );
}

export function MethodologyPage() {
  return (
    <Page title="How we pick the best card" what="Here is how we do the math, in plain words.">
      <h2>Where the facts come from</h2>
      <p>We read each bank’s own website first, then check other trusted sites. A person reviews every change. Each card shows the date we last checked it. If it’s been more than {STALE_DAYS} days, we tell you. If we haven’t double-checked a card yet, we say so.</p>
      <h2>Which card gives the most back</h2>
      <p>Some cards give cash back. Some give points. We turn points into dollars so we can compare. Then we show how many dollars you get back for every $100 you spend.</p>
      <ul>
        <li>Example: a card gives 4 points for every $1 at restaurants. Each point is worth about 1.5¢. So you get about 6¢ for every $1, or <strong>$6 for every $100</strong>.</li>
        <li>Some bonuses stop after you spend a certain amount. We tell you when that happens.</li>
        <li>Some bonuses only count if you book on the bank’s travel website. We tell you that too.</li>
        <li>Some cards have bonus stores that change every 3 months. We only count them when they’re on.</li>
      </ul>
      <h2>What points are worth</h2>
      <p>Points can be worth more or less depending on how you use them. We use a careful, middle value. Cash back is always worth what it says.</p>
      <h2>Free money</h2>
      <p>We add up free money at full value: $10 every month counts as $120 a year. You only really get it if you use it.</p>
    </Page>
  );
}

const FAQ: [string, React.ReactNode][] = [
  ['Is PerkPilot really free?', 'Yes. No ads, no paid version, and no bank pays us.'],
  ['Do I need to sign up?', 'No. Your cards are saved on your phone.'],
  ['How do I use my cards on another phone?', <>Go to <Link to="/backup">Save or move my cards</Link> and copy your secret link. Open it on the other phone.</>],
  ['I cleared my browser and my cards are gone.', <>Sorry! That’s how browsers work. If you saved a secret link or backup file, open it on the <Link to="/backup">backup page</Link>.</>],
  ['Why did you pick that card?', 'We pick the card that gives you the most dollars back for every $100, only from the cards you have. Tap “Why?” under the answer to see the math.'],
  ['What is “free money”?', 'Many cards give you money back for certain things, like $10 for Uber every month. If you don’t use it in time, it’s gone. We help you remember.'],
  ['What does “the month you got this card” mean?', 'Some free money comes back once a year, starting from when you opened the card. Tell us the month and year, and we’ll track it.'],
  ['Are the numbers always right?', 'We try hard, but banks change things often. Each card shows when we checked it. If you see a mistake, tap “Report a mistake” on the card page.'],
  ['Which cards are here?', 'US personal credit cards. Business cards and debit cards are not here yet.'],
];
export function FaqPage() {
  return (
    <Page title="Questions people ask" what="Quick answers. Tap a question to open it.">
      <Accordion items={FAQ.map(([q, a]) => ({ id: q, summary: q, content: <p>{a}</p> }))} />
    </Page>
  );
}

export function DisclaimerPage() {
  return (
    <Page title="The small print" what="Please read this before you rely on PerkPilot.">
      <ul>
        <li>PerkPilot gives information, <strong>not money advice</strong>.</li>
        <li>We are not part of any bank or card company. Card names belong to their owners. Our card pictures are just drawings.</li>
        <li>Banks change their rules and fees often. Always check with your bank before you count on something.</li>
        <li>When we mention a card you don’t have, it’s just for your information. We are not telling you to apply.</li>
        <li>What points are worth is our best guess. Yours may be different.</li>
      </ul>
    </Page>
  );
}

/** Placeholder until the full Terms page lands (wave B renders docs/legal/TERMS.md). */
export function TermsPage() {
  return (
    <Page title="Terms of use" what="The short version of the rules for using PerkPilot.">
      <ul>
        <li><strong>Free to use.</strong> PerkPilot is free. There are no ads and no bank pays us.</li>
        <li><strong>Not money advice.</strong> Card facts change often and can be wrong. Always check with your bank before you decide.</li>
        <li><strong>Your account is yours.</strong> If you make an account, keep your password safe. You can delete your account and data at any time.</li>
        <li><strong>Be kind.</strong> Don’t misuse the app or try to break it.</li>
      </ul>
      <p>See also <Link to="/privacy">Your privacy</Link> and <Link to="/disclaimer">The small print</Link>.</p>
    </Page>
  );
}
