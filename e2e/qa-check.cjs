// QA regression checks found in the exploratory pass (docs/QA-REPORT.md): layout at 320–1280px, numbers that must
// match between pages, dates on tricky days, undo, clear-all, keyboard use, back button, deep links, 404, data failure.
const { launch, baseUrl, reporter, watch, seed, RAVI, pick, MAIN_BUTTON } = require('./lib.cjs');
const OPT = '[aria-label^="Matching"] ion-item'; // store/card combobox options
const BASE = baseUrl();
const { ok, finish } = reporter();
const url = p => `${BASE}#${p}`;
const money = s => Number(String(s).replace(/[$,]/g, ''));
const errors = [];

async function ctxFor(browser, { width = 390, height = 844, cards, clock, colorScheme, quiet } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme, serviceWorkers: 'block', isMobile: width < 500, hasTouch: width < 500, permissions: ['clipboard-read', 'clipboard-write'] });
  if (cards) await seed(ctx, { cardIds: cards });
  const page = await ctx.newPage();
  if (clock) await page.clock.setFixedTime(new Date(clock));
  if (!quiet) watch(page, errors, BASE);
  return { ctx, page };
}
const h1 = page => page.locator('#main h1').first();
const seen = loc => loc.first().waitFor({ timeout: 8000 }).then(() => true, () => false);

async function homeFold(browser) {
  console.log('\n== Home: search above the fold, placeholder fits');
  for (const width of [320, 390]) {
    const { ctx, page } = await ctxFor(browser, { width, height: width === 320 ? 640 : 844 });
    await page.goto(url('/'));
    const box = page.getByRole('textbox', { name: 'Which cards do you have?' });
    await box.waitFor();
    const r = await box.boundingBox();
    const tabTop = page.viewportSize().height;
    if (width === 390) ok(r.y + r.height <= tabTop, `${width}px: search box visible without scrolling (bottom ${Math.round(r.y + r.height)} ≤ screen ${Math.round(tabTop)})`);
    const fits = await box.evaluate(el => {
      const cs = getComputedStyle(el), c = document.createElement('canvas').getContext('2d');
      c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const box = el.getBoundingClientRect().width - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return c.measureText(el.placeholder).width <= box; // text area inside border + padding (search inputs report clientWidth oddly)
    });
    ok(fits, `${width}px: search placeholder not cut off`);
    await ctx.close();
  }
}

async function typos(browser) {
  console.log('\n== Misspelled card names');
  const { ctx, page } = await ctxFor(browser);
  await page.goto(url('/'));
  const box = page.getByRole('textbox', { name: 'Which cards do you have?' });
  for (const [q, want] of [['saphire', /Sapphire/], ['amx gold', /American Express.*Gold/], ['capitol one', /Capital One/], ['amex plat', /^The Platinum Card/]]) {
    await box.fill(q);
    const first = await page.locator(OPT).first().locator('ion-label > div').first().innerText().catch(() => '');
    ok(want.test(first), `"${q}" → ${first}`);
  }
  await ctx.close();
}

async function toastsAndUndo(browser) {
  console.log('\n== Toasts stay above the tab bar; Undo works');
  for (const width of [320, 390, 1280]) {
    const { ctx, page } = await ctxFor(browser, { width });
    await page.goto(url('/'));
    await page.getByRole('button', { name: /^Amex Gold/ }).first().click();
    const t = await page.locator('.toast').first().boundingBox();
    const tab = width < 820 ? await page.locator('ion-tab-bar').boundingBox() : null;
    const overlap = width < 820 && t.y + t.height > tab.y;
    ok(!overlap, `${width}px: toast does not cover the tab bar`);
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('perkpilot.v1')).cardIds.length) === 0, `${width}px: Undo removes the card again`);
    await ctx.close();
  }
  {
    const { ctx, page } = await ctxFor(browser, { width: 320, height: 640 });
    await page.goto(url('/'));
    await page.getByRole('textbox', { name: 'Which cards do you have?' }).fill('discover');
    await page.locator(OPT).first().click();
    await page.locator('.toast').nth(1).waitFor(); await page.waitForTimeout(300);
    const free = await page.getByRole('link', { name: /Done — show me my results/ }).evaluate(b => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.contains(e) || b.getRootNode().host === e || !!b.getRootNode().host?.contains(e); });
    ok(free, '320×640: messages after the first card do not cover the "Done" button');
    await ctx.close();
  }
  const { ctx, page } = await ctxFor(browser, { cards: RAVI });
  await page.goto(url('/'));
  await page.getByRole('button', { name: /More options for .*Gold/ }).click(); // the card's overflow menu
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  ok(await seen(page.getByText('You have 3 cards.')), 'remove card from home');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  ok(await seen(page.getByText('You have 4 cards.')), 'Undo brings the card back');
  await ctx.close();
}

async function numbersMatch(browser) {
  console.log('\n== Numbers match between pages (Busy Ravi)');
  const { ctx, page } = await ctxFor(browser, { cards: RAVI, clock: '2026-12-06T12:00:00' });
  await page.goto(url('/'));
  // ONE definition of "ends this month" (plain.ts endsThisMonth): Home = Free money header = first Free money group = calendar.
  const tile = await page.getByTestId('month-money').innerText();
  ok(/ends this month/.test(tile), 'home says "ends this month"');
  const tileAmt = money(tile.match(/\$[\d,.]+/)[0]);
  await page.goto(url('/free-money')); await page.reload(); await h1(page).waitFor();
  const firstGroup = page.getByTestId('fm-group').first();
  ok(/ends this month$/.test(await firstGroup.locator('h2').innerText()), 'first free-money group is "ends this month"');
  const sum = async loc => Math.round(100 * (await loc.allInnerTexts()).reduce((t, x) => t + money(x.match(/\$[\d,.]+/)[0]), 0)) / 100;
  const groupSum = await sum(firstGroup.getByTestId('fm-item-title'));
  const header = money(await page.getByTestId('ends-this-month').innerText());
  ok(tileAmt === groupSum && header === groupSum, `home "ends this month" $${tileAmt} = Free money header $${header} = first group $${groupSum}`);
  ok(groupSum > 200, `December: yearly money ending Dec 31 is included ($${groupSum})`);
  await page.goto(url('/calendar')); await page.reload(); await h1(page).waitFor();
  const cal = money(await page.getByTestId('month-open-2026-12').innerText());
  ok(cal === groupSum, `calendar Dec 2026 $${cal} = everything ending this month on Free money $${groupSum}`);
  await page.goto(url('/free-money')); await page.reload(); await h1(page).waitFor();
  const yearly = money(await page.getByTestId('year-total').innerText());
  let cardSum = 0;
  for (const id of RAVI) {
    await page.goto(url(`/card/${id}`)); await page.reload(); await h1(page).waitFor();
    const el = page.getByTestId('card-free-year');
    cardSum += (await el.count()) ? money((await el.innerText()).match(/\$[\d,]+/)[0]) : 0;
  }
  ok(yearly === cardSum, `Free money yearly total $${yearly} = sum of card pages $${cardSum}`);
  // $ per $100 for groceries: Which card = card page = compare
  await page.goto(url('/which-card/groceries')); await page.reload();
  await page.getByRole('heading', { name: /Use your Amex Gold/ }).waitFor();
  const wc = (await page.getByTestId('answer-per100').innerText()).match(/\$[\d.]+/)[0];
  await page.goto(url('/card/amex-gold')); await page.reload(); await h1(page).waitFor();
  const cp = (await page.getByTestId('earn-groceries').locator('strong').innerText()).match(/\$[\d.]+/)[0];
  await page.goto(url('/compare')); await page.reload(); await h1(page).waitFor();
  const cmpRow = await page.locator('#main').innerText();
  ok(wc === cp && cmpRow.includes(wc), `groceries with Amex Gold: Which card ${wc} = card page ${cp} = compare`);
  await ctx.close();
  // A lone Freedom Unlimited is plain cash back: 1.5% = $1.50 per $100, and the reason must not contradict the number.
  const solo = await ctxFor(browser, { cards: ['chase-freedom-unlimited'] });
  await solo.page.goto(url('/which-card/other'));
  await solo.page.getByTestId('answer-per100').waitFor();
  const t = await solo.page.locator('#main').innerText();
  ok(/^\$1\.50\s+estimated back for every \$100/.test(await solo.page.getByTestId('answer-per100').innerText()), 'lone Freedom Unlimited: $1.50 per $100 on everything else');
  ok(!/Freedom Flex, would give about \$5/.test(t), 'rotating donation bonus is not shown as "everything else"');
  await solo.ctx.close();
}

async function dates(browser) {
  console.log('\n== Deadlines on tricky days');
  const cases = [
    ['2026-12-31T23:00:00', 'Use before Dec 31 · ends this month', null],
    ['2027-01-01T00:30:00', 'Use before Jan 31 · ends this month', 'Use before Mar 31'],
    ['2027-03-31T20:00:00', 'Use before Mar 31 · ends this month', 'Use before Jun 30'],
    ['2028-02-29T10:00:00', 'Use before Feb 29 · ends this month', 'Use before Mar 31'],
  ];
  for (const [when, first, second] of cases) {
    const { ctx, page } = await ctxFor(browser, { cards: RAVI, clock: when });
    await page.goto(url('/free-money')); await h1(page).waitFor();
    const heads = await page.getByTestId('fm-group').locator('h2').allInnerTexts();
    ok(heads[0] === first && (!second || heads[1] === second), `${when.slice(0, 10)}: groups ${heads.slice(0, 2).join(' / ')}`);
    await page.goto(url('/')); await page.reload();
    const home = await page.getByTestId('month-money').innerText();
    ok(/this month/.test(home), `${when.slice(0, 10)}: home talks about this month`);
    const homeAmt = (home.match(/\$[\d,.]+/) || ['$0'])[0];
    await page.goto(url('/free-money')); await page.reload(); await h1(page).waitFor();
    ok(await page.getByTestId('ends-this-month').innerText() === homeAmt || !/\$/.test(home), `${when.slice(0, 10)}: home ${homeAmt} = Free money "ends this month"`);
    await ctx.close();
  }
}

async function noFreeMoney(browser) {
  console.log('\n== A card with no free money');
  const { ctx, page } = await ctxFor(browser, { cards: ['citi-double-cash'] });
  await page.goto(url('/'));
  ok(/don’t give any/.test(await page.getByTestId('month-money').innerText()), 'home says the cards give none, kindly');
  await page.goto(url('/free-money')); await page.reload();
  ok(await seen(page.getByText(/Your cards don’t give free money like this/)), 'Free money page explains');
  await page.goto(url('/card/citi-double-cash')); await page.reload();
  ok(await seen(page.getByText(/doesn’t give extra free money/)), 'card page explains');
  await page.goto(url('/card/amex-gold')); await page.reload();
  ok(await seen(page.getByText('Here is what the Amex Gold gives you, in plain words.')), 'card you don’t have says "the", not "your"');
  await ctx.close();
}

async function clearAll(browser) {
  console.log('\n== Remove everything');
  const { ctx, page } = await ctxFor(browser, { cards: RAVI });
  await page.goto(url('/backup'));
  await page.getByRole('button', { name: /Remove everything/ }).click();
  await page.getByRole('button', { name: 'Yes, remove everything' }).click();
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('perkpilot.v1') || '{"cardIds":[]}').cardIds.length) === 0, 'all cards removed');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('perkpilot.v1')).cardIds.length) === 4, 'Undo brings everything back');
  await page.getByRole('button', { name: /Remove everything/ }).click();
  await page.getByRole('button', { name: 'Yes, remove everything' }).click();
  await page.locator('ion-tab-button', { hasText: 'Home' }).click();
  ok(await seen(page.getByRole('textbox', { name: 'Which cards do you have?' })), 'home shows the first-visit picker after removing everything');
  await ctx.close();
}

async function keyboard(browser) {
  console.log('\n== Keyboard only');
  const { ctx, page } = await ctxFor(browser, { width: 1280 });
  await page.goto(url('/'));
  await page.getByRole('textbox', { name: 'Which cards do you have?' }).waitFor();
  await page.keyboard.press('Tab');
  ok(await page.evaluate(() => document.activeElement.classList.contains('skip') && document.activeElement.getBoundingClientRect().left >= 0), 'first Tab shows "Skip to content"');
  let noRing = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      let e = document.activeElement; const name = (e.innerText || e.getAttribute('aria-label') || e.tagName).slice(0, 25);
      while (e.shadowRoot?.activeElement) e = e.shadowRoot.activeElement; // Ionic keeps the real button inside
      const ring = x => { const cs = x && getComputedStyle(x); return !!cs && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2; };
      return { ok: ring(e) || ring(e.closest('.field')), name };
    });
    if (!r.ok) noRing.push(r.name);
  }
  ok(noRing.length === 0, `focus ring visible on every stop${noRing.length ? ': missing on ' + noRing.join(', ') : ''}`);
  await page.getByRole('textbox', { name: 'Which cards do you have?' }).focus();
  await page.keyboard.type('discover');
  await page.keyboard.press('Enter');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('perkpilot.v1')).cardIds.includes('discover-it-cash-back')), 'Enter in search adds the first match');
  await ctx.close();
}

async function navigation(browser) {
  console.log('\n== Back button, deep links, 404, data failure');
  const { ctx, page } = await ctxFor(browser, { cards: RAVI });
  await page.goto(url('/'));
  await page.locator('ion-tab-button', { hasText: 'Which card?' }).click();
  await page.getByRole('link', { name: /Groceries/ }).click();
  await page.getByRole('heading', { name: /Use your/ }).waitFor();
  await page.goBack();
  ok(new URL(page.url()).hash === '#/which-card', `back → ${new URL(page.url()).hash}`);
  await page.goBack();
  ok(await seen(page.getByText('You have 4 cards.')), 'back again → My cards');
  for (const [p, want] of [['/card/amex-gold', 'American Express Gold Card'], ['/which-card/groceries', /Use your Amex Gold/], ['/calendar', /Reminders calendar/], ['/compare', /Compare two cards/]]) {
    await page.goto(url(p)); await page.reload();
    const t = await (p === '/which-card/groceries' ? page.getByRole('heading', { name: want }) : h1(page)).innerText();
    ok(typeof want === 'string' ? t.includes(want) : want.test(t), `deep link ${p} works after reload`);
  }
  await page.goto(url('/this/does/not/exist')); await page.reload();
  ok(/can’t find that page/.test(await h1(page).innerText()) && await seen(page.getByText(/link may be old/)), '404 is friendly and explains');
  ok(await seen(page.getByRole('link', { name: 'Go to my cards' })), '404 offers a way home');
  await ctx.close();
  const f = await ctxFor(browser, { quiet: true }); // failed requests below are expected
  await f.page.route('**/data/*.json', r => r.abort());
  await f.page.goto(url('/free-money'));
  ok(await seen(f.page.getByText('We couldn’t load the card facts.')), 'data load failure shows a friendly message');
  await f.page.unroute('**/data/*.json');
  await f.page.getByRole('button', { name: 'Try again' }).click();
  await h1(f.page).waitFor();
  ok(/Free money/.test(await h1(f.page).innerText()), '"Try again" recovers');
  await f.ctx.close();
}

// Banned words (docs/UX-SPEC.md) on EVERY page, outside opened-on-demand details. "credit card" and "credit score" are fine.
const BANNED = /\b(benefits?|credits?(?! (?:cards?|scores?))|perks?|multipliers?|\d+(\.\d+)?x|earn rate|cpp|cents per point|valuation|currency|currencies|membership rewards|ultimate rewards|period|monthly|quarterly|semi-?annual|anniversary|open date|annual fee|net value|wallet|merchants?|export|import|share link|rotating|sign-up bonus|transfer partners?|missed)\b|\.ics/ig;
const ALL_ROUTES = ['/welcome', '/buy-a-home', '/calculators', '/calculators/rent-or-buy', '/calculators/take-home', '/', '/add', '/which-card', '/which-card/groceries', '/which-card/store/costco', '/free-money', '/more', '/planner', '/add-next', '/compare', '/trip', '/rotating', '/bonuses', '/points', '/transfers', '/worth-it', '/more-to-get', '/report', '/subscriptions', '/budget', '/due', '/applications', '/goals', '/net-worth', '/progress', '/check-in', '/card/amex-gold', '/card/citi-double-cash', '/backup', '/about', '/faq', '/privacy', '/methodology', '/disclaimer', '/calendar', '/nope'];
async function kidWords(browser) {
  console.log('\n== Kid test: plain words on every page');
  for (const cards of [[], RAVI]) {
    const { ctx, page } = await ctxFor(browser, { cards });
    for (const r of ALL_ROUTES) {
      await page.goto(url(r)); await page.reload(); await h1(page).waitFor(); await page.waitForTimeout(100);
      const text = await page.evaluate(() => {
        const main = document.querySelector('#main'), out = [];
        const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        for (let n; (n = tw.nextNode());) {
          const e = n.parentElement;
          // Legal documents are shown word for word (docs/legal), so they are not held to the plain-words list.
          if (e.closest('.sr-only, [aria-hidden=true], article.legal, .legal, .accordion-collapsed [slot=content], .accordion-collapsing [slot=content]') || (e.closest('details') && !e.closest('summary'))) continue;
          if (e.getBoundingClientRect().width) out.push(n.textContent);
        }
        return out.join(' ');
      });
      const bad = [...new Set((text.match(BANNED) || []).map(w => w.toLowerCase()))];
      ok(bad.length === 0, `${cards.length} cards ${r}: no jargon${bad.length ? ' — found: ' + bad.join(', ') : ''}`);
      // Answer pages open with the answer itself.
      const intro = await page.locator(r.startsWith('/which-card/') && cards.length ? '#ans-h' : '#main [data-testid=page-what]').first().innerText().catch(() => '');
      ok(intro.length > 10, `${cards.length} cards ${r}: first line explains the page`);
      const filled = await page.locator(MAIN_BUTTON).evaluateAll(els => els.filter(e => e.getBoundingClientRect().width && !e.closest('.toast')).length);
      ok(filled <= 1, `${cards.length} cards ${r}: at most one filled main button (${filled})`);
    }
    await ctx.close();
  }
}

async function secretLink(browser) {
  console.log('\n== Secret link on a new phone');
  const { ctx, page } = await ctxFor(browser, { cards: RAVI });
  await page.goto(url('/backup'));
  await page.getByRole('button', { name: /Copy my secret link/ }).click();
  const link = await page.getByLabel('Your link').inputValue();
  const other = await ctxFor(browser);
  await other.page.goto(link);
  const dlg = other.page.getByRole('dialog', { name: 'Load these cards?' });
  await dlg.waitFor();
  await other.page.waitForTimeout(600); // the sheet slides up
  await other.page.keyboard.press('Tab');
  ok(await dlg.getAttribute('aria-modal') === 'true' && await other.page.evaluate(() => !!document.activeElement.closest('ion-modal')), 'the "Load these cards?" dialog is modal and takes focus on Tab');
  await other.page.keyboard.press('Escape');
  await dlg.waitFor({ state: 'detached' }).catch(() => {});
  ok(await dlg.count() === 0 && !other.page.url().includes('?w='), 'Escape closes it and nothing is loaded');
  ok(await other.page.evaluate(() => !localStorage.getItem('perkpilot.v1') || JSON.parse(localStorage.getItem('perkpilot.v1')).cardIds.length === 0), 'no cards loaded after Escape');
  await other.page.goto(link); await other.page.reload();
  await other.page.getByRole('button', { name: 'Yes, load these cards' }).click();
  ok(await seen(other.page.getByText('You have 4 cards.')), 'Yes → the 4 cards appear');
  await other.ctx.close(); await ctx.close();
}

(async () => {
  const browser = await launch();
  try {
    // Two lines of work side by side: the long word check, and everything else.
    await Promise.all([[kidWords], [homeFold, typos, toastsAndUndo, numbersMatch, dates, noFreeMoney, clearAll, keyboard, secretLink, navigation]].map(async fns => { for (const fn of fns) await fn(browser); }));
  } catch (e) { ok(false, String(e && e.stack || e)); }
  ok(errors.length === 0, `no console errors / external requests${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' || ') : ''}`);
  await browser.close();
  finish();
})();
