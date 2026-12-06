import { Link } from 'react-router-dom';
import { REPO_URL, STALE_DAYS } from '../config';
import { usePageTitle } from '../lib/usePageTitle';

function Page({ title, children }: { title: string; children: React.ReactNode }) {
  usePageTitle(title);
  return <article className="prose"><h1>{title}</h1>{children}</article>;
}

export function AboutPage() {
  return (
    <Page title="About Laabh">
      <p><em>Laabh</em> (Hindi/Sanskrit लाभ: “gain, benefit”) helps people get the most from the credit cards they already have. It is free, has no accounts, and runs entirely in your browser.</p>
      <h2>How it works</h2>
      <ol>
        <li><strong>Add your cards.</strong> Search the catalog of US consumer credit cards. Your wallet is saved in your browser.</li>
        <li><strong>Track benefits.</strong> See every credit grouped by reset period, tick off what you’ve used, and see how much is left this year.</li>
        <li><strong>Pick the right card.</strong> For any spending category or store, see which card in <em>your</em> wallet earns the most.</li>
        <li><strong>Never miss a reset.</strong> Download a calendar file with reminders.</li>
      </ol>
      <h2>Principles</h2>
      <ul>
        <li>Wallet-first: everything is computed from the cards you say you own.</li>
        <li>Trust over revenue: no affiliate links, sponsored ranking, ads or analytics.</li>
        <li>Honest data: every card shows its sources, when it was last verified, and a confidence label. Spot a mistake? Use “Report an error” on the card page.</li>
      </ul>
      <p>The project is open source: <a href={REPO_URL} rel="noopener noreferrer">{REPO_URL.replace('https://', '')}</a>. US cards only; business cards are not covered yet.</p>
    </Page>
  );
}

export function PrivacyPage() {
  return (
    <Page title="Data &amp; privacy">
      <p>Short version: <strong>your wallet never leaves your device.</strong></p>
      <ul>
        <li><strong>No account, no server-side storage.</strong> Laabh is a static website. There is no database to hold your data.</li>
        <li><strong>What is stored in your browser:</strong> the cards you added, card open dates, benefits you marked used, optional point balances, sign-up bonus dates, spending estimates and settings, under the key <code>laabh.v1</code> in localStorage.</li>
        <li><strong>No tracking.</strong> No analytics, cookies, advertising or third-party requests. Fonts and images are generated locally.</li>
        <li><strong>Share links</strong> (<code>?w=…</code>) contain your wallet encoded in the link itself. Anyone with the link can read it, so share it only with people you trust. It is not encrypted.</li>
        <li><strong>Clearing browser data erases your wallet.</strong> Use a share link or “Export JSON” on the <Link to="/wallet#backup">wallet page</Link> as backup. “Clear all my data” deletes everything we stored.</li>
        <li><strong>Calendar files</strong> are generated in your browser and downloaded to your device.</li>
      </ul>
      <p>We never ask for card numbers, logins or any bank information, and you should never enter them here.</p>
    </Page>
  );
}

export function MethodologyPage() {
  return (
    <Page title="Methodology">
      <h2>Where the data comes from</h2>
      <p>Card facts (fees, earn rates, credits) are collected from issuer pages first, cross-checked against reputable public sources, then reviewed by a human before publishing. Every card lists its source links and a “last verified” date. Cards not verified in {STALE_DAYS} days get a warning. A card marked “Unverified” was drafted from prior knowledge and still needs a check.</p>
      <h2>Ranking cards for a category</h2>
      <p>For each card in your wallet we take the multiplier that applies to the category, then multiply by the cents-per-point value of the card’s currency:</p>
      <p><code>effective ¢ per $1 = multiplier × cents per point</code></p>
      <ul>
        <li><strong>Caps:</strong> we rank on the headline rate and show the cap and the rate after it. If a capped card ties another, the uncapped one wins.</li>
        <li><strong>Rotating categories:</strong> counted only in quarters where the category is listed; the next quarter’s categories are noted.</li>
        <li><strong>Portal-only earn</strong> (e.g. hotels booked through an issuer’s travel site) is flagged because it needs a specific way of booking.</li>
        <li><strong>Everything else</strong> falls back to the card’s base rate.</li>
        <li>You can switch to raw multiplier, which ignores point values.</li>
      </ul>
      <h2>Valuation policy</h2>
      <p>Points are worth different amounts to different people. For each currency we publish a conservative, a typical, and an optimistic cents-per-point figure, based on commonly cited public valuations and what typical redemptions return. The typical value is the default; cash back is always 1¢. You can override any currency on the <Link to="/best">Best card</Link> page, and your override is saved only in your browser.</p>
      <h2>Annual benefit value</h2>
      <p>Credit values are face value: a $10 monthly credit counts as $120 a year. That is the most you could get, not what you will get; you only benefit from credits you would use anyway. One-time credits are excluded from annual figures, and multi-year credits are spread over four years.</p>
      <h2>Reset periods</h2>
      <p>Calendar credits reset on January 1, quarter starts (Jan/Apr/Jul/Oct) or half-year starts (Jan/Jul). Anniversary credits reset on your card open date each year. If your open date is February 29 we use February 28 in non-leap years. Issuers sometimes differ, so check your card’s terms.</p>
    </Page>
  );
}

const FAQ: [string, React.ReactNode][] = [
  ['Is Laabh really free?', 'Yes. There are no ads, no premium tier and no affiliate links. Rankings are never influenced by payments.'],
  ['Do I need to sign up?', 'No. Your wallet is stored in your browser. Use a share link or export file to move it to another device.'],
  ['I cleared my browser data and my wallet is gone.', 'Unfortunately that is how browser storage works. If you saved a share link or exported a file, open the link or import the file from the wallet page.'],
  ['Why does the “best card” differ from what I expected?', 'We rank by effective cents per dollar using point values you can adjust, and only among cards in your wallet. Merchant coding can also differ; see the Merchants page.'],
  ['How do anniversary credits work?', 'Tell us the date you opened the card (month, day and year). The credit then resets each year on that date.'],
  ['Are the numbers always right?', 'We try hard, but issuers change terms often. Each card shows when it was verified. Please use “Report an error” if you spot a problem.'],
  ['Which cards are covered?', 'US consumer credit cards. Business cards, non-US cards and debit cards are not included yet.'],
];
export function FaqPage() {
  return (
    <Page title="Frequently asked questions">
      {FAQ.map(([q, a]) => <details key={q} className="panel" style={{ marginBottom: 10 }}><summary><strong>{q}</strong></summary><p style={{ marginTop: 8 }}>{a}</p></details>)}
    </Page>
  );
}

export function DisclaimerPage() {
  return (
    <Page title="Disclaimer">
      <p>Laabh is an informational tool. It is <strong>not financial, tax or legal advice</strong> and is not affiliated with, endorsed by or sponsored by any card issuer or payment network. Card names and logos belong to their owners; we use only text and generated artwork.</p>
      <p>Card terms, rewards, credits and fees change frequently and may vary by individual. Information may be out of date or incorrect even when marked verified. Always confirm current terms with the issuer before applying or relying on a benefit. Suggestions such as “best card you don’t own” are informational and are not recommendations to apply for any product.</p>
      <p>Point valuations are estimates and your actual value will vary. The service is provided as is, without warranties, to the extent permitted by law.</p>
    </Page>
  );
}
