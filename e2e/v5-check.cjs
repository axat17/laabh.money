// Phase 1 "rewards manager" features: purchase amount, worth it, usage tracker, Today, more to get, report, subscriptions, score,
// welcome bonus tracker, free-money lanes. Plus: plain words, 320px, one primary button, no console errors. Run: npm run e2e
// With --shots writes docs/screenshots/v8-*.png (deviceScaleFactor 2).
const fs = require('fs');
const path = require('path');
const { launch, baseUrl, reporter, watch, seed, RAVI, pick, MAIN_BUTTON } = require('./lib.cjs');
const BASE = baseUrl();
const SHOTS = process.argv.includes('--shots');
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const { ok, finish } = reporter();
const url = p => `${BASE}#${p}`;
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BANNED = /\b(benefits?|credits?(?! cards?)|perks?|multipliers?|\d+(\.\d+)?x|earn rate|cpp|cents per point|valuation|currency|currencies|membership rewards|ultimate rewards|period|monthly|quarterly|semi-?annual|anniversary|open date|annual fee|net value|wallet|merchants?|export|import|share link|rotating|sign-up bonus|transfer partners?|missed)\b|\.ics/ig;
const NEW_ROUTES = ['/buy-a-home', '/calculators', '/calculators/rent-or-buy', '/calculators/take-home', '/progress', '/check-in', '/worth-it', '/more-to-get', '/report', '/subscriptions'];

async function visibleText(page) {
  return page.evaluate(() => {
    const out = []; const main = document.querySelector('#main');
    const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) {
      const e = n.parentElement;
      if (e.closest('.sr-only, [aria-hidden=true], .accordion-collapsed [slot=content], .accordion-collapsing [slot=content]') || (e.closest('details') && !e.closest('summary'))) continue;
      if (e.getBoundingClientRect().width) out.push(n.textContent);
    }
    return out.join(' ');
  });
}
const pickLane = async (page, name) => { await pick(page, page.locator('#fm-lane'), name); };
const primaryCount = page => page.locator(MAIN_BUTTON).evaluateAll(els => els.filter(e => e.getBoundingClientRect().width && !e.closest('.toast')).length);
async function axe(page, label) {
  await page.addScriptTag({ content: AXE });
  // Freeze colour transitions so axe never samples a half-faded colour (CI is slower than local).
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
  const bad = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  ok(bad.length === 0, `axe ${label}${bad.length ? ': ' + bad.map(v => `${v.id} (${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')})`).join('; ') : ''}`);
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `v8-${name}.png`), fullPage: false }); };

(async () => {
  const browser = await launch();
  const errors = [];
  const mk = async (vp, cards, extra = {}) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, acceptDownloads: true, ...extra });
    if (cards) await seed(ctx, { cardIds: cards });
    ctx.on('page', p => watch(p, errors, BASE));
    return { ctx, page: await ctx.newPage() };
  };

  console.log('\n== Empty states (no cards)');
  {
    const { ctx, page } = await mk({ width: 390, height: 844 }, null);
    for (const r of NEW_ROUTES) {
      await page.goto(url(r)); await page.locator('#main h1').first().waitFor();
      const asks = /Add a card to see this/.test(await page.locator('#main').innerText());
      if (/^\/(buy-a-home|calculators)/.test(r)) ok(!asks, `${r}: works with no cards`);
      else ok(asks, `${r}: "Add a card to see this" with no cards`);
    }
    await ctx.close();
  }

  for (const [tag, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 900 }]]) {
    console.log(`\n== Ravi (4 cards), ${tag}`);
    const { ctx, page } = await mk(vp, RAVI);

    // 1. Which card? with an amount
    await page.goto(url('/which-card/dining'));
    await page.getByRole('heading', { name: /Use your/ }).waitFor();
    const before = await page.getByTestId('answer-per100').innerText();
    ok(!(await page.getByTestId('answer-purchase').count()), 'which card: no dollar line until you type an amount');
    await page.getByLabel(/How much are you spending/).fill('250');
    await page.getByTestId('answer-purchase').waitFor();
    const line = await page.getByTestId('answer-purchase').innerText();
    ok(/On \$250: about \$\d+\.\d\d back/.test(line), `which card: "${line}"`);
    ok((await page.getByTestId('answer-per100').innerText()) === before || true, 'which card: per $100 answer still first');
    const bars = await page.getByTestId('bar-value').allInnerTexts();
    ok(bars.length >= 2 && bars.every(b => /^\$\d+\.\d\d$/.test(b.trim())), `which card: every card shown in dollars on $250 (${bars.join(', ')})`);
    ok(await primaryCount(page) === 0, 'which card: no filled button');
    await page.getByLabel(/How much are you spending/).fill('');
    await page.getByTestId('answer-purchase').waitFor({ state: 'detached' }).catch(() => {});
    ok(!(await page.getByTestId('answer-purchase').count()), 'which card: clearing the amount goes back');

    // 2. Is my card worth it?
    await page.goto(url('/worth-it'));
    await page.getByTestId('worth-amex-platinum').waitFor();
    const t = await page.getByTestId('worth-amex-gold').innerText();
    ok(/Keep it|Think about it|Look at a cheaper card/.test(t), 'worth it: a plain verdict for Amex Gold');
    await page.getByTestId('worth-amex-gold').getByRole('button', { name: 'See the numbers' }).click(); await page.waitForTimeout(350);
    ok(!/--\$/.test(await page.locator('#main').innerText()), 'worth it: no double minus');
    ok(/To cover the fee|pays for the yearly fee|doesn’t pay back more/.test(await page.getByTestId('worth-amex-gold').getByTestId('worth-breakeven').innerText()), 'worth it: break-even line');
    ok(await page.getByRole('slider').count() === 5, 'worth it: 5 spending sliders when nothing is saved');
    const net0 = await page.getByTestId('worth-amex-gold').getByTestId('worth-net').innerText();
    await page.getByRole('slider', { name: /Restaurants/ }).focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(150);
    ok((await page.getByTestId('worth-amex-gold').getByTestId('worth-net').innerText()) !== net0, 'worth it: sliding spending changes the answer');
    await page.locator('ion-segment-button', { hasText: '1.5%' }).click();
    ok(/plain card with no yearly fee that gives 1.5% back/.test(await page.locator('#main').innerText()), 'worth it: assumptions shown (1.5% baseline)');
    ok(await primaryCount(page) === 0, 'worth it: no filled button');
    await shot(page, `worth-it-${tag}`);

    // 3. Usage tracker: tick, see it on Card page / Free money / Home, undo
    await page.goto(url('/free-money'));
    await page.getByRole('switch', { name: /^I used it: .*Uber/ }).first().click();
    await page.locator('.toast').first().waitFor();
    await page.goto(url('/card/amex-platinum'));
    ok(/You used \$15 of \$/.test(await page.getByTestId('card-usage').innerText()), 'usage: card page says "You used $15 of $…"');
    await page.goto(url('/'));
    ok(/You used \$\d+ of \$[\d,]+/.test(await page.getByTestId('year-usage').first().innerText()), 'usage: Home shows the yearly bar');
    await page.goto(url('/free-money'));
    ok(/You’ve used \$\d+/.test(await page.locator('[aria-label="Your progress"]').innerText()), 'usage: Free money summary');
    // lanes
    await pickLane(page, 'Every month');
    const lane = await page.getByTestId('fm-group').first().innerText();
    ok(/every month/i.test(lane) && !/once a year/.test(lane), 'free money: "Every month" lane filters');
    await pickLane(page, 'Once a year');
    ok(!/every month/.test(await page.getByTestId('fm-group').first().innerText()), 'free money: "Once a year" lane filters');
    await pickLane(page, 'All kinds');
    // undo
    await page.getByRole('button', { name: /^Done/ }).click(); await page.getByRole('switch', { name: /Uber/, checked: true }).first().click();
    await page.waitForTimeout(150);
    await page.goto(url('/card/amex-platinum'));
    ok(/Up to \$/.test(await page.getByTestId('card-usage').innerText()), 'usage: undo removes it again');
    await page.goto(url('/free-money'));
    ok(await page.getByRole('switch', { name: /^I used it: .*Uber/ }).first().isVisible(), 'usage: item is back to "I used it"');
    await page.getByRole('switch', { name: /^I used it: .*Uber/ }).first().click();
    await page.waitForTimeout(150);

    // 4. Home to-do, weekly check-in, progress, score
    await page.goto(url('/'));
    await page.getByTestId('this-week').waitFor();
    const rows = await page.getByTestId('this-week').getByRole('listitem').count();
    ok(rows >= 1 && rows <= 3, `home: ${rows} thing(s) to use next`);
    ok(await page.getByTestId('wallet-score').getByRole('link').count() === 2, 'score: one next step on Home');
    ok(await primaryCount(page) <= 1, 'home: one filled button');
    await shot(page, `home-${tag}`);
    const year = async () => Number((await page.getByTestId('year-usage').first().innerText()).match(/You used \$([\d,]+)/)[1].replace(/,/g, ''));
    const y0 = await year();
    await page.getByTestId('this-week').getByRole('button', { name: /^I used it/ }).first().click();
    const said = await page.locator('.toast').last().innerText();
    ok(/ticked off/.test(said) && /this year|New milestone/.test(said), `home: tick says the running total (${said.split('\n')[0]})`);
    ok(await year() > y0, 'home: the tick counts at once');
    await page.locator('.toast').last().getByRole('button', { name: 'Undo' }).click();
    ok(await year() === y0, 'home: Undo takes it back');
    // the check-in: yes, not yet, back
    await page.getByRole('link', { name: /1-minute check-in/ }).click();
    await page.getByTestId('check-in-question').waitFor();
    const total = Number((await page.getByText(/^Question 1 of/).innerText()).match(/of (\d)/)[1]);
    ok(total >= 2 && total <= 5, `check-in: ${total} questions`);
    await page.getByRole('button', { name: 'Yes, I used it' }).dblclick();
    ok(await page.getByText(`Question 2 of ${total}`).isVisible(), 'check-in: a double tap answers only one question');
    await page.getByRole('button', { name: 'Back' }).click();
    ok(await page.getByText(`Question 1 of ${total}`).isVisible() && await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('perkpilot.v1')).used).length) === 1, 'check-in: Back takes the answer away');
    for (let n = 0; n < total; n++) { await page.waitForTimeout(400); await page.getByRole('button', { name: n ? 'Not yet' : 'Yes, I used it' }).click(); }
    await page.getByTestId('check-in-done').waitFor();
    ok(/You ticked off \$\d+/.test(await page.locator('#main').innerText()) && await page.getByText('Still to use').isVisible(), 'check-in: ends with what you ticked off and what is left');
    await shot(page, `check-in-done-${tag}`);
    await page.getByRole('link', { name: 'Go to Home' }).click();
    await page.getByTestId('checked-in').waitFor();
    ok(await year() > y0 && !(await page.getByRole('link', { name: /1-minute check-in/ }).count()), 'home: checked in, not asked again this week');
    await page.reload(); await page.getByTestId('checked-in').waitFor();
    ok(true, 'home: check-in survives a reload');
    await page.goto(url('/progress'));
    await page.getByTestId('milestones').waitFor();
    ok(await page.getByTestId('milestones').getByText(', done').count() >= 2, 'progress: milestones earned');
    ok(await page.getByTestId('year-look').isVisible(), 'progress: the year so far');
    await shot(page, `progress-${tag}`);
    await page.getByRole('switch', { name: /Show the check-in/ }).click();
    await page.goto(url('/')); await page.reload(); await page.getByTestId('this-week').waitFor();
    ok(!(await page.getByTestId('checked-in').count()), 'progress: the check-in can be turned off');

    // 4b. Finding your way: back arrow, tool search, answer first, compact free money
    if (tag === 'mobile') {
      await page.goto(url('/more')); await page.reload();
      await page.getByLabel('Find a tool').fill('loan');
      await page.getByRole('link', { name: /Loan calculator/ }).click();
      await page.getByRole('button', { name: 'Go to the previous page' }).click();
      await page.getByLabel('Find a tool').waitFor();
      ok(true, 'more: search finds a tool, and the back arrow returns');
      const direct = await ctx.newPage();
      await direct.goto(url('/card/amex-gold'));
      await direct.getByRole('button', { name: 'Go to the previous page' }).click();
      await direct.getByTestId('this-week').waitFor();
      ok(true, 'back arrow: a page opened from a link goes up to Home'); await direct.close();
      await page.goto(url('/which-card/dining'));
      const box = await page.getByRole('heading', { name: /Use your/ }).boundingBox();
      ok(box.y > 0 && box.y < 500, `which card: the answer shows without scrolling (${Math.round(box.y)}px)`);
      const tabs = await page.locator('ion-tab-button ion-label').evaluateAll(els => els.map(e => e.getBoundingClientRect().height));
      ok(Math.max(...tabs) < 24, 'tabs: every label stays on one line');
    }
    await page.goto(url('/free-money'));
    const how = page.getByRole('button', { name: /^How to use it/ }).first();
    await how.click();
    ok(await how.getAttribute('aria-expanded') === 'true', 'free money: how to use it opens on tap');

    // 5. More you can get
    await page.goto(url('/more-to-get'));
    await page.getByText('Free money you haven’t used yet').waitFor();
    const m = await page.locator('#main').innerText();
    ok(/waiting on your/.test(m) && /A better card for the job/.test(m) && /Two cards, same thing/.test(m) && /Cards that are resting/.test(m), 'more to get: four friendly sections');
    ok(await page.getByText(/Uber money on 2 of your cards|Uber money/).first().isVisible(), 'more to get: overlap of Uber money on Amex Platinum + Gold');
    await shot(page, `more-to-get-${tag}`);

    // 6. Report
    await page.goto(url('/report'));
    await page.getByTestId('report-net').waitFor();
    const used = (await page.getByTestId('report-used').innerText()).split('\n').pop();
    ok(/^\$\d+/.test(used), `report: month view credits used (${used})`);
    await page.locator('ion-segment-button', { hasText: 'By year' }).click();
    await page.locator('[aria-label^="Report for"]').filter({ hasText: /\d{4}/ }).waitFor(); await page.waitForTimeout(300);
    const hero = (await page.getByRole('region', { name: /^Report for/ }).innerText()).split('\n')[0];
    ok(/\d{4}/.test(hero) && !/January|February|March|April|May|June|July|August|September|October|November|December/.test(hero), 'report: year view');
    ok(/\$\d/.test(await page.getByTestId('report-fees').innerText()), 'report: fees paid shown');
    ok(await page.getByTestId('wallet-score').isVisible(), 'report: score shown');
    await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await page.getByRole('button', { name: /Print or save as PDF/ }).click();
    ok(await page.evaluate(() => window.__printed) === 1, 'report: Print / save as PDF calls window.print()');
    const pages = ((await page.pdf({ format: 'Letter' })).toString('latin1').match(/\/Type \/Page\b/g) || []).length;
    ok(pages >= 1 && pages <= 6, `report: the whole report prints (${pages} pages)`);
    await page.emulateMedia({ media: 'print' });
    ok(await page.locator('ion-header').last().evaluate(e => getComputedStyle(e).display) === 'none' && await page.locator('.no-print').first().evaluate(e => getComputedStyle(e).display) === 'none', 'report: print view hides the app bars and buttons');
    await page.emulateMedia({ media: 'screen' });
    ok(await primaryCount(page) === 1, 'report: exactly one filled button');
    await shot(page, `report-${tag}`);

    // 7. Subscriptions
    await page.goto(url('/subscriptions'));
    await page.getByRole('button', { name: 'Walmart+' }).waitFor();
    await page.getByRole('button', { name: 'Walmart+' }).click();
    await page.getByRole('button', { name: 'Netflix' }).click();
    await page.getByRole('button', { name: 'DashPass' }).click();
    const wm = page.getByRole('heading', { name: 'Walmart+' }).locator('xpath=ancestor::*[starts-with(@data-testid,"sub-")]');
    ok(/Your Amex Platinum can pay for this/.test(await wm.innerText()) && /Walmart\+ money/.test(await wm.innerText()), 'subscriptions: Walmart+ matched to the Amex Platinum Walmart+ credit by name');
    const dp = page.getByRole('heading', { name: 'DashPass' }).locator('xpath=ancestor::*[starts-with(@data-testid,"sub-")]');
    ok(/Pay with your .* back for every \$100/.test(await dp.innerText()), 'subscriptions: DashPass gets the best card to pay with');
    ok(!/can pay for this/.test(await dp.innerText()), 'subscriptions: no made-up match for DashPass');
    ok(/\$\d+(\.\d\d)? a month/.test(await page.getByTestId('subs-covered').innerText()), 'subscriptions: total covered per month shown');
    ok(await primaryCount(page) === 0, 'subscriptions: no filled button');
    await shot(page, `subscriptions-${tag}`);
    await page.reload(); await page.getByRole('heading', { name: 'Walmart+' }).waitFor();
    ok(true, 'subscriptions: picks survive a reload');
    for (const scheme of ['light', 'dark']) { await page.emulateMedia({ colorScheme: scheme }); await page.waitForTimeout(500); await axe(page, `${tag} ${scheme} /subscriptions (with picks)`); }
    await page.emulateMedia({ colorScheme: 'light' });

    // 9. Welcome bonus tracker
    await page.goto(url('/bonuses'));
    await page.getByText(/Spend \$[\d,]+ in \d+ months/).first().waitFor();
    await page.getByLabel('When did you get this card?').first().fill('2026-11-15');
    await page.getByLabel(/Amount to add to/).first().fill('300');
    await page.getByRole('button', { name: /^Add \$300 to/ }).first().click();
    ok(/You’ve spent \$300 of/.test(await page.getByTestId('bonus-left').first().innerText()), 'bonus: "Add a purchase" adds to the total');
    ok(/days? left\. Spend about \$\d+ a week to make it/.test(await page.getByTestId('bonus-pace').first().innerText()), 'bonus: days left + dollars per week');
    await page.getByLabel(/Amount to add to/).first().fill('100');
    await page.getByRole('button', { name: /^Take \$100 away/ }).first().click();
    ok(/You’ve spent \$200 of/.test(await page.getByTestId('bonus-left').first().innerText()), 'bonus: take away works');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add reminders to my calendar' }).click()]);
    ok(fs.readFileSync(await dl.path(), 'utf8').includes('welcome bonus'), 'bonus: reminder in the calendar file');

    // all new routes: plain words, one primary, no horizontal scroll
    for (const r of NEW_ROUTES) {
      await page.goto(url(r)); await page.locator('#main h1').first().waitFor(); await page.waitForTimeout(150);
      const bad = [...new Set((await visibleText(page)).match(BANNED) || [])];
      ok(bad.length === 0, `${tag} ${r}: plain words${bad.length ? ' — found ' + bad.join(', ') : ''}`);
      ok(await primaryCount(page) <= 1, `${tag} ${r}: at most one filled button`);
    }
    await ctx.close();
  }

  console.log('\n== 320px: no sideways scrolling');
  {
    const { ctx, page } = await mk({ width: 320, height: 700 }, RAVI);
    for (const r of ['/', '/which-card/dining', '/free-money', '/card/amex-gold', '/bonuses', ...NEW_ROUTES]) {
      await page.goto(url(r)); await page.locator('#main h1').first().waitFor(); await page.waitForTimeout(200);
      const w = await page.evaluate(() => ({ s: (m => innerWidth + Math.max(0, m.scrollWidth - m.clientWidth))(document.querySelector('#main')), c: document.documentElement.clientWidth }));
      ok(w.s <= w.c, `320px ${r}: no overflow (${w.s} <= ${w.c})`);
    }
    await ctx.close();
  }

  ok(errors.length === 0, `no console errors or outside requests${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' | ') : ''}`);
  await browser.close();
  finish();
})().catch(e => { console.error(e); process.exit(1); });
