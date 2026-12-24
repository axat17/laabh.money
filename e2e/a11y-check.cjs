// Accessibility: runs axe-core on every route at 390px and 1280px, light and dark. Fails on serious/critical violations.
const fs = require('fs');
const OPT = '[aria-label^="Matching"] ion-item'; // store/card combobox options
const { launch, baseUrl, reporter, seed, RAVI } = require('./lib.cjs');
const TOOL_PATHS = ['/welcome', '/buy-a-home', '/calculators', '/calculators/rent-or-buy', '/calculators/take-home', '/planner', '/add-next', '/compare', '/trip', '/rotating', '/bonuses', '/points', '/transfers', '/worth-it', '/more-to-get', '/report', '/subscriptions', '/budget', '/due', '/applications', '/goals', '/net-worth', '/progress', '/check-in'];
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = baseUrl();
const { ok, finish } = reporter();
const ROUTES = ['/', '/which-card', '/which-card/groceries', '/which-card/store/costco', '/free-money', '/more', ...TOOL_PATHS,
  '/card/amex-gold', '/backup', '/alerts', '/near-me', '/about', '/faq', '/privacy', '/methodology', '/disclaimer', '/calendar', '/no-such-page'];

async function scan(page, label) {
  await page.mouse.move(0, 400); // buttons are paler under the pointer
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); // check hidden details too
  await page.addScriptTag({ content: AXE });
  // Freeze colour transitions so axe never samples a half-faded colour (CI is slower than local).
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
  const bad = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  ok(bad.length === 0, `axe ${label}${bad.length ? ': ' + bad.map(v => `${v.id} (${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')})`).join('; ') : ''}`);
}

(async () => {
  const browser = await launch();
  // Four looks at once: phone and computer, light and dark.
  await Promise.all([['light', 390], ['light', 1280], ['dark', 390], ['dark', 1280]].map(async ([colorScheme, width]) => {
    // Empty first visit
    let ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme, reducedMotion: 'reduce' });
    let page = await ctx.newPage();
    await page.goto(`${BASE}#/`); await page.getByRole('textbox', { name: 'Which cards do you have?' }).waitFor();
    await scan(page, `${width} ${colorScheme} / (no cards)`);
    await page.getByRole('textbox', { name: 'Which cards do you have?' }).fill('gold');
    await page.locator(OPT).first().waitFor();
    await page.locator(OPT).first().click();
    await page.locator('.toast').first().waitFor(); await page.waitForTimeout(400);
    await scan(page, `${width} ${colorScheme} / (search results + toast)`);
    await ctx.close();
    // With cards
    ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
    await seed(ctx, { cardIds: RAVI });
    page = await ctx.newPage();
    for (const r of ROUTES) {
      await page.goto(`${BASE}#${r}`);
      await page.locator('#main h1').first().waitFor();
      await page.waitForTimeout(100);
      await scan(page, `${width} ${colorScheme} ${r}`);
    }
    // Secret link opened on a new phone: the "Load these cards?" dialog
    await page.goto(`${BASE}#/backup`);
    await page.getByRole('button', { name: /Copy my secret link/ }).click();
    const link = await page.getByLabel('Your link').inputValue();
    const other = await browser.newContext({ viewport: { width, height: 844 }, colorScheme, reducedMotion: 'reduce' });
    const p2 = await other.newPage();
    await p2.goto(link);
    await p2.getByRole('dialog', { name: 'Load these cards?' }).waitFor();
    await scan(p2, `${width} ${colorScheme} secret-link dialog`);
    await other.close();
    await ctx.close();
  }));
  await browser.close();
  finish();
})().catch(e => { console.error(e); process.exit(1); });
