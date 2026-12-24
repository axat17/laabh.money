// Static guide pages with worked examples, computed by the same code the app uses (docs/seo.md).
import { balanceTransfer, simulate } from '../../src/lib/debt/payoff';
import { monthsPlain } from '../../src/lib/debt/money';
import { nextQuarter, prettyDate, quarterOf } from '../../src/lib/dates';
import type { ValuationCtx } from '../../src/lib/earn';
import { usd } from '../../src/lib/format';
import { issuerShort, money100, plainify, shortName } from '../../src/lib/plain';
import { blockEnd, blockStart, blockWords } from '../../src/lib/tools/words';
import { html, relRoot, type Raw } from './html';
import { disclaimer, layout, type Page, type SeoData, type SeoOptions } from './pages';

interface Guide { slug: string; name: string; title: string; description: string; h1: string; lead: string; body: (root: string) => Raw }
const row = (cells: (string | Raw)[]) => html`<tr>${cells.map((c, i) => html`<td${i ? html` class="num"` : ''}>${c}</td>`)}</tr>`;
const table = (head: string[], rows: (string | Raw)[][]) => html`<table><thead><tr>${head.map(h => html`<th scope="col">${h}</th>`)}</tr></thead><tbody>${rows.map(row)}</tbody></table>`;
const one = (balance: number, aprPct: number, pay: number) => simulate([{ id: 'x', name: 'Card', balance, aprPct, minPayment: pay }], 0, 'avalanche');
const ESTIMATE = html`<p class="small">We add interest once a month. Real cards add it every day, so your numbers will be a little different. This is not financial advice.</p>`;

function bonusStores(d: SeoData, o: SeoOptions, ctx: ValuationCtx): Guide {
  const now = quarterOf(o.today), next = nextQuarter(now);
  const cards = d.cards.filter(c => c.rotatingSchedule.length && c.status === 'open').sort((a, b) => a.name.localeCompare(b.name));
  const names = cards.map(shortName).join(' and ');
  const part = (q: { year: number; quarter: number }, title: string) => html`<h2>${title}: ${prettyDate(blockStart(q.year, q.quarter))} to ${prettyDate(blockEnd(q.year, q.quarter))}</h2>
${cards.map(c => {
    const r = c.rotatingSchedule.find(x => x.year === q.year && x.quarter === q.quarter);
    if (!r) return html`<p><strong>${shortName(c)}:</strong> the bank hasn’t said yet.</p>`;
    const cpp = ctx.currencies.find(x => x.id === c.currencyId)?.cppDefault ?? 1;
    return html`<div class="box"><p><strong>${shortName(c)}</strong><br>${plainify(r.label ?? r.categories.join(', '))}</p>
<p>About ${money100(Math.round(r.multiplier * (c.rewardType === 'cashback' ? 1 : cpp) * 100) / 100)} back for every $100${r.capUsd ? `, on the first ${usd(r.capUsd)} you spend there in those 3 months` : ''}.${r.activationRequired ? ` Turn it on first in your ${issuerShort(c.issuer)} app or website.` : ''}</p></div>`;
  })}`;
  return {
    slug: 'bonus-stores', name: 'Bonus stores right now', h1: `Bonus stores, ${blockWords(now.quarter)} ${now.year}`,
    title: `${names}: 5% bonus stores for ${blockWords(now.quarter)} ${now.year} | PerkPilot`,
    description: `Where ${names} give extra money back right now, what comes next, the spending limit, and how to turn it on.`,
    lead: 'Some cards give extra money back at different stores every 3 months. You have to turn it on each time.',
    body: root => html`${part(now, 'Right now')}${part(next, 'Next')}
<a class="cta" href="${root}#/rotating">Get a reminder in PerkPilot →</a>${disclaimer(d.meta.generatedAt)}`,
  };
}

const payoff: Guide = {
  slug: 'credit-card-payoff', name: 'How long to pay off a credit card', h1: 'How long will it take to pay off my credit card?',
  title: 'Credit card payoff calculator: how long, and how much interest | PerkPilot',
  description: 'See how long it takes to pay off $1,000 to $10,000 on a credit card, and how much interest you pay, for different payments each month.',
  lead: 'Paying a bit more each month saves a lot. These examples use a 22% yearly rate.',
  body: root => html`<a class="cta" href="${root}#/payoff">Work it out with your own numbers →</a>
${[[1000, [30, 50, 100, 200]], [3000, [75, 100, 150, 300]], [5000, [125, 150, 250, 500]], [10000, [250, 300, 500, 1000]]].map(([bal, pays]) => html`<h2>If you owe ${usd(bal as number)}</h2>
${table(['You pay each month', 'Time to finish', 'Interest you pay'], (pays as number[]).map(p => { const r = one(bal as number, 22, p); return r.capped ? [usd(p), 'Never', '—'] : [usd(p), monthsPlain(r.months), usd(Math.round(r.totalInterest))]; }))}`)}
<h2>Owe money on more than one card?</h2>
<p>Pay the smallest payment on every card, then put anything extra on the card with the highest rate. That costs the least. Some people start with the smallest balance instead, because finishing one feels good. Both work.</p>
<p>The free payoff plan in PerkPilot compares both for you. No account needed, and your numbers stay on your device.</p>${ESTIMATE}`,
};

const transfer: Guide = {
  slug: 'balance-transfer', name: 'Is moving a card balance worth it?', h1: 'Is a balance transfer worth it?',
  title: 'Balance transfer calculator: is the fee worth it? | PerkPilot',
  description: 'Moving a card balance to a 0% card costs a fee, often 3% to 5%. See how much you save on $2,000 to $10,000.',
  lead: 'You move what you owe to a card with a 0% rate for a while. You pay a fee, but often save much more in interest.',
  body: root => html`<a class="cta" href="${root}#/payoff">Try it with your own numbers →</a>
<h2>What you could save</h2>
<p>These examples compare staying on a 22% card with moving to a card that has 0% for 15 months, a 3% fee, and 22% after that.</p>
${table(['You owe', 'You pay each month', 'Interest if you stay', 'Cost if you move', 'You save'], ([[2000, 100], [5000, 250], [5000, 350], [10000, 400], [10000, 700]] as const).map(([b, p]) => {
    const r = balanceTransfer({ balance: b, currentAprPct: 22, payment: p, feePct: 3, introMonths: 15, newAprPct: 22 });
    return [usd(b), usd(p), usd(Math.round(r.keep.interest)), usd(Math.round(r.move.interest + r.move.fee)), usd(Math.round(r.saves ?? 0))];
  }))}
<h2>Before you move it</h2>
<ul class="plain"><li>Try to finish before the 0% ends. The normal rate starts on whatever is left.</li><li>You usually can’t move a balance between two cards from the same bank.</li><li>Pay on time every month. One late payment can end the 0% early.</li><li>New purchases may not get 0%. Check before you shop with the card.</li></ul>${ESTIMATE}`,
};

const rule524: Guide = {
  slug: 'chase-5-24', name: 'The Chase 5/24 rule', h1: 'What is the Chase 5/24 rule?',
  title: 'Chase 5/24 rule explained in plain words, with a free tracker | PerkPilot',
  description: 'Chase usually says no if you opened 5 or more cards in the last 24 months. What counts, what doesn’t, and when a card drops off.',
  lead: 'If you opened 5 or more credit cards in the last 24 months, Chase will usually say no to a new one.',
  body: root => html`<a class="cta" href="${root}#/applications">Count mine in PerkPilot →</a>
<h2>What counts</h2><ul class="plain"><li>Personal credit cards from any bank, not just Chase.</li><li>Cards you opened and then closed.</li><li>Often, cards where someone added you as an extra user. You can ask Chase to look again without those.</li></ul>
<h2>What usually doesn’t count</h2><ul class="plain"><li>Applications the bank said no to.</li><li>Most business cards, because many banks don’t report them on your personal record.</li><li>Car loans, student loans and mortgages.</li></ul>
<h2>When does a card stop counting?</h2><p>The day after 24 months from when it was opened. A card opened on March 10, 2025 stops counting on March 11, 2027.</p>
<p>Chase doesn’t publish this rule. It comes from many people’s experience, and Chase can change it at any time.</p>`,
};

export function guidePages(d: SeoData, o: SeoOptions, ctx: ValuationCtx): Page[] {
  const guides = [bonusStores(d, o, ctx), payoff, transfer, rule524];
  const page = (dir: string, g: Omit<Guide, 'slug' | 'body'>, body: Raw, crumbs: { name: string; path: string }[]): Page =>
    ({ path: `${dir}index.html`, html: layout(o, { dir, title: g.title, description: g.description, h1: g.h1, lead: g.lead, crumbs, body }) });
  const index = { name: 'Guides', h1: 'Short guides with real numbers', title: 'Free credit card guides and calculators in plain words | PerkPilot', lead: 'Quick answers, worked out for you.',
    description: 'Free plain-words guides: this season’s bonus stores, how long it takes to pay off a card, whether moving a balance is worth it, and the Chase 5/24 rule.' };
  return [
    page('guides/', index, html`<ul class="plain">${guides.map(g => html`<li><a href="${relRoot('guides/')}guides/${g.slug}/">${g.name}</a></li>`)}</ul>`, [{ name: 'Guides', path: 'guides/' }]),
    ...guides.map(g => { const dir = `guides/${g.slug}/`; return page(dir, g, g.body(relRoot(dir)), [{ name: 'Guides', path: 'guides/' }, { name: g.name, path: dir }]); }),
  ];
}
