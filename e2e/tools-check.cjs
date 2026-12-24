// Tools pages UX check (docs/UX-SPEC.md "More tools pages"). Run against a preview server:
//   npm run build && npx vite preview --port 4173 &  node e2e/tools-check.cjs [baseUrl] [--shots]
// Or just: npm run e2e  (builds, starts a preview server and runs every e2e/*-check.cjs).
// With --shots writes docs/screenshots/v2-tools-<name>-mobile.png for planner, add-next, compare.
const { chromium } = require('playwright');
const { pick } = require('./lib.cjs');
const fs = require('fs');
const path = require('path');
const BASE = (process.argv.find(a => a.startsWith('http')) || 'http://localhost:4173/').replace(/\/?$/, '/');
const SHOTS = process.argv.includes('--shots');
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
// Spec banned-word table + tool-specific jargon (visible text only; closed "details" sections are not scanned).
const BANNED = /\b(multiplier|cpp|currency|period|anniversary|merchant|export|import|net value|semiannual|quarterly|valuation|missed|annual fee|sign-?up bonus|transfer partners?|rotating|wallet|membership rewards|ultimate rewards|cents per point|earn rate)\b|\.ics|\b\d+(\.\d+)?x\b/i;
const SAMPLE = { v: 1, cardIds: ['amex-gold', 'amex-platinum', 'chase-sapphire-preferred', 'chase-freedom-flex'] };
const fails = [];
const ok = (cond, msg) => { if (!cond) { fails.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const url = p => `${BASE}#${p}`;
const origin = BASE.replace(/#.*/, '').replace(/\/$/, '');

function watch(page, errors) {
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) errors.push(`external request: ${u}`); });
}
async function readIcs(page, click) {
  const [dl] = await Promise.all([page.waitForEvent('download'), click()]);
  const t = fs.readFileSync(await dl.path(), 'utf8');
  return t.startsWith('BEGIN:VCALENDAR') && t.includes('BEGIN:VEVENT') && t.trim().endsWith('END:VCALENDAR');
}
const mainText = page => page.locator('#main').innerText();
const money = async (page, testid) => Number((await page.getByTestId(testid).first().innerText()).replace(/[^0-9.]/g, ''));

const PAGES = {
  '/budget': async (page, tag) => {
    const left = page.getByTestId('budget-left');
    if (await page.getByRole('button', { name: 'Set up budget' }).count()) {
      await page.getByRole('button', { name: 'Set up budget' }).click();
      await page.getByTestId('budget-setup-total').waitFor();
      ok(/\$2,000 a month/.test(await page.getByTestId('budget-setup-total').innerText()), 'budget: setup adds up the starter categories');
      await page.getByRole('button', { name: 'Save budget' }).click();
    }
    await left.waitFor();
    ok(/\$2,000 left to spend/.test(await left.innerText()), 'budget: shows the whole budget left to spend');
    await page.getByRole('button', { name: 'Add spending' }).click();
    const amt = page.getByRole('textbox', { name: 'Amount in dollars' });
    ok(await amt.evaluate(async el => { for (let i = 0; i < 40 && el !== document.activeElement; i++) await new Promise(r => setTimeout(r, 100)); return el === document.activeElement; }), 'budget: amount field is focused when the sheet opens');
    await amt.fill('12.50'); await amt.press('Enter');
    await page.getByText(/\$1,987\.50 left to spend/).waitFor();
    ok(true, 'budget: Enter saves and the amount left goes down');
    await shot(page, 'budget', tag);
    await page.getByRole('button', { name: /^Groceries, .*See spending/ }).click();
    await page.getByTestId('budget-cat-left').waitFor();
    ok(await page.getByTestId('budget-best-card').count() === 1, 'budget: category shows the best card for it');
    await page.getByRole('button', { name: /^Edit \$12\.50/ }).click();
    const amt2 = page.getByRole('textbox', { name: 'Amount in dollars' });
    await amt2.fill('20'); await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText(/\$580 left/).first().waitFor();
    ok(true, 'budget: editing an entry updates the amount left');
    await page.getByRole('button', { name: /^Delete \$20/ }).click();
    await page.getByText(/\$600 left/).first().waitFor();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByText(/\$580 left/).first().waitFor();
    ok(true, 'budget: delete then Undo brings the entry back');
    await page.getByRole('button', { name: 'Back to budget' }).click();
  },
  '/due': async (page, tag) => {
    await page.getByTestId('due-row').first().waitFor();
    ok(await page.getByTestId('due-summary').count() === 0, 'due: no summary until a card has a limit and balance');
    await page.getByTestId('due-row').first().click();
    await page.getByLabel(/Card limit/).fill('10000');
    await page.getByLabel(/Balance now/).fill('1200');
    await page.getByLabel(/Statement closing day/).fill('5');
    await page.getByLabel(/Payment due day/).fill('15');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByTestId('due-summary').waitFor();
    ok(/12% of your limits/.test(await page.getByTestId('due-summary').innerText()), 'due: summary shows percent of limits used');
    ok(/Using 12% of your limit/.test(await mainText(page)) && /Due (today|tomorrow|in \d+ days) \(/.test(await mainText(page)), 'due: row shows due text and utilization');
    ok(await readIcs(page, () => page.getByRole('button', { name: 'Add due dates to my calendar' }).click()), 'due: calendar file downloads');
    await shot(page, 'due', tag);
    await page.getByTestId('due-row').first().click();
    await page.getByRole('button', { name: 'Clear' }).click();
    await page.getByTestId('due-summary').waitFor({ state: 'detached' });
    ok(true, 'due: Clear removes the details');
  },
  '/applications': async (page, tag) => {
    await page.getByRole('button', { name: 'Add application' }).waitFor();
    ok(/0\s+new personal cards in the last 24 months/.test(await mainText(page)) && /You are at 0 of 5/.test(await mainText(page)), 'applications: starts at 0 with the 5/24 rule shown');
    ok(/Rules change\. Check with the issuer before you apply\./.test(await mainText(page)), 'applications: rules caveat is shown');
    await page.getByRole('button', { name: 'Add application' }).click();
    await page.getByLabel('Card', { exact: true }).fill('Test starter card');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByTestId('app-row').waitFor();
    ok(/1\s+new personal card in the last 24 months/.test(await mainText(page)) && /You are at 1 of 5/.test(await mainText(page)), 'applications: an approved personal card counts');
    await page.getByTestId('app-row').click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByTestId('app-row').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByTestId('app-row').waitFor();
    ok(true, 'applications: delete then Undo brings it back');
    await pick(page, page.locator('ion-select').first(), 'March');
    ok(/posts in March \(in \d+ days\)/.test(await mainText(page)), 'applications: fee month shows days to go');
    ok(await readIcs(page, () => page.getByRole('button', { name: 'Add fee reminders to my calendar' }).click()), 'applications: fee reminders file downloads');
    await shot(page, 'applications', tag);
  },
  '/goals': async (page, tag) => {
    await page.getByRole('button', { name: 'Add goal' }).first().waitFor();
    ok(/Save for something specific/.test(await mainText(page)), 'goals: empty state explains in one sentence');
    await page.getByRole('button', { name: 'Trip' }).click();
    ok(await page.getByLabel('What are you saving for?').inputValue() === 'Trip', 'goals: example name pre-fills the form');
    await page.getByLabel('Goal amount').fill('1200');
    await page.getByLabel('Saved so far').fill('200');
    const d = new Date(); d.setFullYear(d.getFullYear() + 1);
    await page.getByLabel(/Date you want it by/).fill(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-28`);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByTestId('goal-row').waitFor();
    ok(/\$200 of \$1,200/.test(await mainText(page)) && /Save about \$[\d.]+ a month to get there by/.test(await mainText(page)), 'goals: row shows progress and a monthly suggestion');
    await shot(page, 'goals', tag);
    await page.getByTestId('goal-row').click();
    await page.getByLabel('Add money', { exact: true }).fill('100');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.waitForFunction(() => /\$300 of \$1,200/.test(document.querySelector('#main').innerText));
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.waitForFunction(() => /\$200 of \$1,200/.test(document.querySelector('#main').innerText));
    ok(true, 'goals: add money then Undo restores the amount');
    await page.getByTestId('goal-row').click();
    await page.getByRole('button', { name: 'Delete this goal' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByTestId('goal-row').waitFor();
    ok(true, 'goals: delete then Undo brings the goal back');
  },
  '/net-worth': async (page, tag) => {
    await page.getByRole('button', { name: 'Add what you own' }).click();
    await page.getByLabel('Name').fill('Savings');
    await page.getByLabel('Amount').fill('5000');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByTestId('networth-total').waitFor();
    ok(/\$5,000/.test(await page.getByTestId('networth-total').innerText()), 'net worth: big number is what you own minus owe');
    await page.getByRole('button', { name: 'Add what you owe' }).click();
    await page.getByLabel('Name').fill('Loan');
    await page.getByLabel('Amount').fill('6000');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.waitForFunction(() => /-\$1,000/.test(document.querySelector('[data-testid=networth-total]').innerText));
    ok(/You own \$5,000 and owe \$6,000/.test(await page.getByTestId('networth-split').innerText()), 'net worth: shows own and owe lines');
    await page.getByRole('button', { name: /Save this month/ }).click();
    await page.getByTestId('networth-history-row').first().waitFor();
    await page.getByRole('button', { name: /Save this month/ }).click();
    ok(await page.getByTestId('networth-history-row').count() === 1, 'net worth: saving twice in a month keeps one snapshot');
    await shot(page, 'networth', tag);
  },
  '/planner': async (page, tag) => {
    await page.getByText(/With your cards you’d get about/).waitFor();
    ok(await page.getByRole('button', { name: /Typical family/ }).getAttribute('aria-pressed') === 'true', 'planner: Typical family preset is the default');
    const g0 = await money(page, 'plan-gross');
    ok(g0 > 0, `planner: answer with zero input ($${g0})`);
    await shot(page, 'planner', tag);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'More for Restaurants & food delivery' }).click();
    const g1 = await money(page, 'plan-gross');
    ok(g1 > g0, `planner: + stepper raises the yearly amount ($${g0} -> $${g1})`);
    const input = page.getByRole('textbox', { name: /Groceries/ });
    await input.fill('2000');
    ok(await money(page, 'plan-gross') > g1, 'planner: typing an amount updates the answer');
    await page.getByRole('button', { name: /Student/ }).click();
    ok(await page.getByRole('button', { name: /Student/ }).getAttribute('aria-pressed') === 'true', 'planner: preset buttons work');
    ok(/Groceries:\s*use your/i.test(await mainText(page)), 'planner: says which card for each thing');
    await page.getByRole('button', { name: /Typical family/ }).click();
  },
  '/add-next': async (page, tag) => {
    await page.getByText('Best next card for you:').waitFor();
    await page.getByRole('button', { name: /Only cards with no yearly fee/ }).click();
    const t = await mainText(page);
    ok(/Best next card for you/.test(t) || /No cards match/.test(t), 'add-next: no-fee filter keeps an answer');
    await page.getByRole('button', { name: /Only cards with no yearly fee/ }).click();
  },
  '/compare': async (page, tag) => {
    await page.getByText('Money back for every $100 you spend').waitFor();
    ok(/\$\d/.test(await page.locator('[aria-label="Reward rates per $100 by kind of shopping"]').first().innerText()), 'compare: dollars side by side with zero input');
    await page.getByRole('button', { name: 'Change card 2' }).click();
    await page.getByLabel('Pick card 2').fill('Discover');
    await page.getByRole('list', { name: 'Matching cards' }).getByRole('button').first().click();
    ok(/discover/i.test(page.url()), 'compare: picking a card updates the comparison');
  },
  '/trip': async page => {
    await page.getByRole('button', { name: /Trip to another country/ }).click();
    await page.getByRole('heading', { name: /Use your/ }).waitFor();
    ok(/No extra fee when you pay in another country/.test(await mainText(page)), 'trip: foreign trip answer in plain words');
    ok(await money(page, 'trip-back') > 0, 'trip: shows dollars back on the amount');
  },
  '/rotating': async page => {
    await page.getByRole('heading', { name: /Freedom Flex/ }).waitFor();
    ok(/back for every \$100/.test(await mainText(page)), 'rotating: dollars per $100');
    const plus = page.getByRole('button', { name: /^More for How much have you spent/ });
    if (await plus.count()) { await plus.first().click(); ok(/left at the bonus/.test(await mainText(page)), 'rotating: spend stepper works'); }
    ok(await readIcs(page, () => page.getByRole('button', { name: 'Add reminders to my calendar' }).click()), 'rotating: reminders file is a valid calendar');
  },
  '/bonuses': async page => {
    await page.getByText(/Spend \$[\d,]+ in \d+ months/).first().waitFor();
    await page.getByLabel('When did you get this card?').first().fill('2026-11-15');
    await page.getByTestId('bonus-left').first().waitFor();
    ok(/to go by/.test(await mainText(page)), 'bonuses: shows how much to go and by when');
    ok(await readIcs(page, () => page.getByRole('button', { name: 'Add reminders to my calendar' }).click()), 'bonuses: reminders file is a valid calendar');
  },
  '/points': async page => {
    await page.getByText(/Your points are worth about/).waitFor();
    await page.getByRole('textbox', { name: /How many Amex points/ }).fill('60000');
    ok(await money(page, 'pts-mid') > 0, 'points: typing a balance shows dollars');
  },
  '/transfers': async page => {
    await page.getByText(/Your Amex points can go to/).waitFor();
    await page.getByLabel('Which airline or hotel do you like?').fill('Hyatt');
    const t = await mainText(page);
    ok(/Hyatt/.test(t) && /become/.test(t), 'transfers: search finds a hotel with plain ratio words');
    await page.getByText('Book a different airline').first().waitFor();
    await page.getByLabel(/Airline to fly/).fill('United');
    const t2 = await mainText(page);
    ok(/Which of my points can get me onto United\?/.test(t2) && /Check the airline’s site for seats and price/.test(t2), 'transfers: pick an airline shows paths and the warning');
  },
};
let shot = async () => {};

async function run(browser, vp, tag) {
  console.log(`\n== ${tag} (${vp.width}px)`);
  const errors = [];
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, acceptDownloads: true, isMobile: vp.width < 500, hasTouch: vp.width < 500 });
  await ctx.addInitScript(s => { if (!localStorage.getItem('perkpilot.v1')) localStorage.setItem('perkpilot.v1', s); }, JSON.stringify(SAMPLE));
  const page = await ctx.newPage();
  watch(page, errors);
  shot = async (p, name, t) => { if (SHOTS) { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `v6-${name}-${t}.png`) }); } };
  for (const [p, act] of Object.entries(PAGES)) {
    await page.goto(url(p));
    await page.locator('#main h1').waitFor();
    try { await act(page, tag); } catch (e) { ok(false, `${p}: main interaction (${String(e.message || e).split('\n')[0]})`); }
    await page.waitForTimeout(100);
    const m = (await page.locator('body').innerText()).match(BANNED);
    ok(!m, `no banned words on ${p}${m ? ` (found "${m[0]}")` : ''}`);
    const small = await page.$$eval('#main button, main input, main select, main .pick, main .cat-tile', els => els.filter(e => { const t = e; const r = t.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 24 || r.width < 24); }).map(e => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30)));
    ok(small.length === 0, `tap targets >= 24px (WCAG 2.2 AA) on ${p}${small.length ? ': ' + small.join(' | ') : ''}`);
  }
  // empty wallet: friendly empty states with a next step
  const ctx2 = await browser.newContext({ viewport: vp });
  const p2 = await ctx2.newPage(); watch(p2, errors);
  for (const p of Object.keys(PAGES)) {
    await p2.goto(url(p)); await p2.locator('#main h1').waitFor();
    ok(await p2.locator('#main ion-button, #main input').count() > 0, `empty wallet: ${p} shows a next step`);
  }
  await ctx2.close();
  for (const w of [320, 390]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const p of Object.keys(PAGES)) {
      await page.goto(url(p)); await page.locator('#main h1').waitFor(); await page.waitForTimeout(100);
      const sw = await page.evaluate(() => (m => innerWidth + Math.max(0, m.scrollWidth - m.clientWidth))(document.querySelector('#main')));
      ok(sw <= w, `no horizontal scroll at ${w}px on ${p} (${sw})`);
    }
  }
  await ctx.close();
  ok(errors.length === 0, `no console errors / external requests${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' || ') : ''}`);
}

(async () => {
  let browser;
  try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); }
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  try {
    await run(browser, { width: 390, height: 844 }, 'mobile');
    await run(browser, { width: 1280, height: 860 }, 'desktop');
  } catch (e) { fails.push(String(e && e.stack || e)); console.log(e); }
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
