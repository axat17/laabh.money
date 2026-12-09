const { stubImages, isIssuerImage } = require('./lib.cjs');
// UX acceptance check (docs/UX-SPEC.md). Run against a preview server:
//   npm run build && npx vite preview --port 4173 &  node e2e/ux-check.cjs [baseUrl] [--shots]
// Uses a globally available `playwright`. Writes screenshots to docs/screenshots/v8-*.png with --shots.
const { chromium } = require('playwright');
const OPT = '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'; // antd AutoComplete options
const fs = require('fs');
const path = require('path');
const BASE = (process.argv.find(a => a.startsWith('http')) || 'http://localhost:4173/').replace(/\/?$/, '/');
const SHOTS = process.argv.includes('--shots');
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const BANNED = /\b(multiplier|cpp|currency|period|anniversary|merchant|export|import|net value|semiannual|quarterly|valuation|missed)\b|\.ics/i;
const fails = [];
const ok = (cond, msg) => { if (!cond) { fails.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const url = p => `${BASE}#${p}`;

async function newCtx(browser, vp, errors) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, acceptDownloads: true, isMobile: vp.width < 500, hasTouch: vp.width < 500, permissions: ['clipboard-read', 'clipboard-write'] });
  ctx.on('page', p => watch(p, errors));
  return ctx;
}
function watch(page, errors) {
  stubImages(page.context());
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('request', r => { const u = r.url(); if (!u.startsWith(BASE.replace(/#.*/, '').replace(/\/$/, '')) && !u.startsWith('data:') && !u.startsWith('blob:') && !isIssuerImage(r)) errors.push(`external request: ${u}`); });
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `v8-${name}.png`), fullPage: false }); };
async function addBySearch(page, q, name) {
  await page.getByLabel('Which cards do you have?').fill(q);
  await page.locator(OPT).filter({ hasText: new RegExp(name) }).first().click();
  await page.getByLabel('Which cards do you have?').fill('');
}

async function run(browser, vp, tag) {
  console.log(`\n== ${tag} (${vp.width}px)`);
  const errors = [];
  // --- Grandma Asha ---
  let ctx = await newCtx(browser, vp, errors);
  let page = await ctx.newPage();
  await page.goto(url('/'));
  await page.getByText('Tell us which credit cards you have').waitFor();
  ok(await page.getByText('Free. No sign-up. Your info stays on your phone.').isVisible(), 'pitch sub-line visible');
  await shot(page, `home-empty-${tag}`);
  await page.getByLabel('Which cards do you have?').fill('Discover');
  let taps = 0;
  await page.locator(OPT).filter({ hasText: /Discover it Cash Back/ }).click(); taps++;
  ok(await page.getByText('Added Discover it Cash Back').first().waitFor({ timeout: 4000 }).then(() => true, () => false), 'added toast with Undo shown');
  ok(await page.getByRole('button', { name: 'Undo' }).first().isVisible(), 'undo visible');
  await page.getByRole('link', { name: /Done — show me my results/ }).click(); taps++;
  await page.getByRole('link', { name: /Groceries/ }).click(); taps++;
  await page.getByRole('heading', { name: /Use your Discover it/ }).waitFor();
  ok(/back for every \$100/.test(await page.locator('main').innerText()), 'Asha sees $ per $100');
  ok(taps <= 5, `Asha answer in ${taps} taps after typing`);
  await ctx.close();

  // --- Busy Ravi ---
  ctx = await newCtx(browser, vp, errors);
  page = await ctx.newPage();
  await page.goto(url('/'));
  await addBySearch(page, 'Amex Platinum', 'Platinum Card from American Express');
  await addBySearch(page, 'Amex Gold', 'American Express Gold');
  await addBySearch(page, 'Sapphire Preferred', 'Chase Sapphire Preferred');
  await addBySearch(page, 'Freedom Unlimited', 'Chase Freedom Unlimited');
  await page.goto(url('/'));
  await page.reload();
  await page.getByRole('heading', { name: 'You have 4 cards.' }).waitFor();
  ok(/ends this month/.test(await page.getByTestId('month-money').innerText()), 'home shows the free money that ends this month');
  await shot(page, `home-cards-${tag}`);
  await page.goto(url('/which-card/dining'));
  await page.getByRole('heading', { name: /Use your/ }).waitFor();
  await page.waitForTimeout(600);
  await shot(page, `which-card-answer-${tag}`);
  // travel-website-only rates never win: flights → Amex Platinum (5x booked directly), Uber/taxi is not Freedom Unlimited's Chase Travel rate
  await page.goto(url('/which-card/flights'));
  ok(/Use your Amex Platinum/.test(await page.getByRole('heading', { name: /Use your/ }).innerText()), 'flights answer is Amex Platinum');
  await page.goto(url('/which-card/transit'));
  const transit = await page.getByRole('heading', { name: /Use your/ }).innerText();
  ok(!/Freedom Unlimited/.test(transit) && !/^\$7\.50$/.test(await page.getByTestId('answer-per100').innerText()), `Uber/taxi answer is not the Chase Travel rate (${transit})`);
  await page.goto(url('/free-money'));
  const uber = page.getByRole('button', { name: /^I used it: \$10 Uber money/ });
  await uber.first().click();
  await page.reload();
  await page.getByRole('button', { name: /^Done/ }).click(); // the "Done" list starts folded
  ok(await page.getByRole('button', { name: /^Used: \$10 Uber money/ }).first().getAttribute('aria-pressed') === 'true', 'Uber tick survives reload');
  await page.getByRole('button', { name: /^Done/ }).click();
  ok(!/missed/i.test(await page.locator('body').innerText()), 'no "missed" on free money');
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
  await shot(page, `free-money-${tag}`);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Add reminders to my calendar/ }).click()]);
  const ics = fs.readFileSync(await dl.path(), 'utf8');
  ok(ics.startsWith('BEGIN:VCALENDAR') && ics.includes('BEGIN:VEVENT') && ics.trim().endsWith('END:VCALENDAR'), 'reminders file is valid calendar');
  // kid test
  for (const p of ['/', '/which-card', '/which-card/groceries', '/which-card/flights', '/free-money', '/more']) {
    await page.goto(url(p)); await page.waitForTimeout(150);
    const m = (await page.locator('body').innerText()).match(BANNED);
    ok(!m, `no banned words on ${p}${m ? ` (found "${m[0]}")` : ''}`);
  }
  // card page
  await page.goto(url('/card/amex-gold'));
  await page.getByText('Is this card worth it?').waitFor();
  await page.waitForTimeout(300);
  await shot(page, `card-page-${tag}`);
  // store search
  await page.goto(url('/which-card'));
  await page.getByLabel(/type the store name/).fill('costco');
  await page.locator(OPT).filter({ hasText: /Costco/ }).first().click();
  await page.getByRole('heading', { name: /Use your/ }).waitFor();
  ok(/only take Visa/.test(await page.locator('main').innerText()), 'Costco Visa caveat shown');
  // mover
  await page.goto(url('/backup'));
  await page.getByRole('button', { name: /Copy my secret link/ }).click();
  const link = await page.getByLabel('Your link').inputValue();
  const ctx2 = await newCtx(browser, vp, errors);
  const p2 = await ctx2.newPage();
  await p2.goto(link);
  await p2.getByRole('dialog', { name: 'Load these cards?' }).waitFor();
  await p2.getByRole('button', { name: 'Yes, load these cards' }).click();
  ok(await p2.getByRole('heading', { name: 'You have 4 cards.' }).waitFor().then(() => true, () => false), 'mover: cards appear on new device');
  await ctx2.close();
  // redirects
  for (const [from, to] of [['/benefits', '/free-money'], ['/wallet', '/'], ['/best', '/which-card'], ['/merchants', '/which-card'], ['/cards', '/add']]) {
    await page.goto(url(from)); await page.waitForTimeout(100);
    ok(new URL(page.url()).hash === `#${to}`, `redirect ${from} -> ${to}`);
  }
  // tap targets
  for (const p of ['/', '/which-card/groceries', '/free-money', '/more', '/backup']) {
    await page.goto(url(p)); await page.waitForTimeout(150);
    const small = await page.$$eval('button, input, select, nav a, .cat-tile, .tile, .more-list a, .pick', els => els.filter(e => !e.closest('.ant-input-clear-icon')).filter(e => { const t = e.closest('.ant-input-affix-wrapper, .ant-input-number, .ant-select, .ant-list-item') || e; const r = t.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 24 || r.width < 24); }).map(e => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30)));
    ok(small.length === 0, `tap targets >= 24px (WCAG 2.2 AA) on ${p}${small.length ? ': ' + small.join(' | ') : ''}`);
  }
  // tools render inside shell
  for (const p of ['/calendar', '/planner', '/add-next', '/compare', '/trip', '/rotating', '/bonuses', '/points', '/transfers', '/about', '/faq', '/privacy']) {
    await page.goto(url(p)); await page.waitForTimeout(150);
    ok(await page.locator('main h1').count() > 0, `renders ${p}`);
  }
  // horizontal scroll at 320 and 390
  for (const w of [320, 390]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const p of ['/', '/which-card/groceries', '/free-money', '/card/amex-platinum', '/more', '/backup', '/calendar']) {
      await page.goto(url(p)); await page.waitForTimeout(150);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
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
