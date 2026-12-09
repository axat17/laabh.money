// Real card pictures: shown when a URL exists, generated art on error, nothing requested when switched off, no layout shift, alt text, dark mode.
// Issuer image requests are always stubbed (e2e/lib.cjs), so this stays offline. Screenshots with --shots -> docs/screenshots/v10-*.png (2x).
const path = require('path');
const { launch, baseUrl, reporter, watch, seed, stubImages } = require('./lib.cjs');
const BASE = baseUrl(), { ok, finish } = reporter();
const SHOTS = process.argv.includes('--shots');
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const CARDS = ['chase-sapphire-preferred', 'chase-freedom-unlimited', 'amex-blue-cash-preferred', 'citi-double-cash', 'apple-card'];
const url = p => `${BASE}#${p}`;
const errors = [];

async function open(browser, { width = 390, height = 844, colorScheme = 'light', wallet = { cardIds: CARDS }, fail = false, watched = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const log = stubImages(ctx, { fail });
  await seed(ctx, wallet);
  const page = await ctx.newPage();
  if (watched) watch(page, errors, BASE);
  return { ctx, page, log };
}
const pics = page => page.locator('img[data-card-picture]');
const shot = (page, name) => SHOTS ? page.screenshot({ path: path.join(OUT, `v10-${name}.png`) }) : null;
const settled = page => page.waitForFunction(() => [...document.images].every(i => i.complete));

(async () => {
  const browser = await launch();

  console.log('\n== Pictures shown (mobile + desktop)');
  for (const [width, height, tag] of [[390, 844, 'mobile'], [1280, 800, 'desktop']]) {
    const { ctx, page, log } = await open(browser, { width, height });
    await page.goto(url('/'));
    await pics(page).first().waitFor({ timeout: 8000 });
    await settled(page);
    const n = await pics(page).count();
    ok(n >= 5, `${tag}: Home shows real pictures (${n})`);
    const info = await pics(page).first().evaluate(i => ({ alt: i.alt, lazy: i.loading, dec: i.decoding, rp: i.referrerPolicy, co: i.crossOrigin, w: i.naturalWidth, https: i.src.startsWith('https://') }));
    ok(/ card$/.test(info.alt) && info.alt.length > 8, `${tag}: meaningful alt text ("${info.alt}")`);
    ok(info.lazy === 'lazy' && info.dec === 'async' && info.rp === 'no-referrer' && !info.co, `${tag}: lazy, async, no-referrer, no crossorigin`);
    ok(info.w > 0 && info.https, `${tag}: picture decoded from an https URL`);
    ok(log.length >= 5, `${tag}: requests went to issuer hosts (stubbed): ${log.length}`);
    await shot(page, `home-cards-${tag}`);
    await page.goto(url('/add')); await pics(page).first().waitFor(); await settled(page);
    ok(await page.locator('[data-picture-note]').count() === 1 && /belong to their issuers/.test(await page.locator('[data-picture-note]').innerText()), `${tag}: Add cards has one footnote with "Pictures off?"`);
    await shot(page, `add-cards-${tag}`);
    await page.goto(url('/card/chase-sapphire-preferred')); await pics(page).first().waitFor(); await settled(page);
    await shot(page, `card-page-${tag}`);
    await page.goto(url('/which-card/dining')); await pics(page).first().waitFor(); await settled(page);
    ok(await page.locator('[data-picture-note]').count() === 1, `${tag}: Which card has one footnote`);
    const onPlate = await page.locator('section[aria-labelledby=ans-h] [data-card-frame]').first().evaluate(f => getComputedStyle(f).backgroundColor);
    ok(onPlate === 'rgb(255, 255, 255)', `${tag}: picture sits on a white plate on the burgundy panel`);
    await shot(page, `which-card-${tag}`);
    await ctx.close();
  }

  console.log('\n== Dark mode');
  {
    const { ctx, page } = await open(browser, { width: 390, colorScheme: 'dark' });
    await page.goto(url('/add')); await pics(page).first().waitFor(); await settled(page);
    ok(await page.locator('[data-card-frame]').first().evaluate(f => getComputedStyle(f).backgroundColor) === 'rgb(28, 47, 87)', 'dark: plate is lifted navy #1C2F57');
    await shot(page, 'add-cards-dark-mobile');
    await ctx.close();
  }

  console.log('\n== No layout shift (box reserved before the picture arrives)');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const { isIssuerHost } = require('./lib.cjs');
    let release; const gate = new Promise(r => { release = r; });
    await ctx.route(u => isIssuerHost(u.hostname), async r => { await gate; await r.fulfill({ status: 200, contentType: 'image/png', body: require('fs').readFileSync(path.join(__dirname, 'fixtures', 'card-0.png')) }); });
    await seed(ctx, { cardIds: CARDS });
    const page = await ctx.newPage();
    await page.goto(url('/'));
    const frames = page.locator('[data-card-frame]');
    await frames.first().waitFor();
    await page.waitForFunction(() => !!document.querySelector('.pp-shimmer'));
    const before = await page.evaluate(() => [...document.querySelectorAll('[data-card-frame]')].map(f => { const r = f.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top + scrollY)]; }));
    ok(await page.locator('.pp-shimmer').count() > 0, 'skeleton shimmer shown while loading');
    release(); await settled(page); await pics(page).first().waitFor();
    await page.waitForFunction(() => !document.querySelector('.pp-shimmer'));
    const after = await page.evaluate(() => [...document.querySelectorAll('[data-card-frame]')].map(f => { const r = f.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top + scrollY)]; }));
    ok(JSON.stringify(before) === JSON.stringify(after), 'card boxes keep size and position after the pictures load');
    ok(before.every(([w, h]) => Math.abs(w / h - 1.586) < 0.05), 'boxes keep the credit-card ratio (1.586)');
    await ctx.close();
  }

  console.log('\n== Fallback when a picture fails');
  {
    const { ctx, page, log } = await open(browser, { fail: true, watched: false });
    await page.goto(url('/'));
    await page.locator('main h1').first().waitFor();
    await page.waitForFunction(() => document.querySelectorAll('img[data-card-picture]').length === 0 && document.querySelectorAll('[data-card-frame]').length >= 5);
    ok(true, 'failed pictures are replaced by generated art');
    const first = log.length;
    await page.goto(url('/add')); await page.goto(url('/')); await page.waitForTimeout(500);
    ok(log.length === first, `the failed URLs are not retried this session (${first} requests, still ${log.length})`);
    await ctx.close();
  }

  console.log('\n== Setting off: no picture requests at all');
  {
    const { ctx, page, log } = await open(browser, { wallet: { cardIds: CARDS, settings: { showPictures: false } } });
    for (const p of ['/', '/add', '/card/chase-sapphire-preferred', '/which-card/dining', '/free-money']) { await page.goto(url(p)); await page.waitForTimeout(300); }
    ok(log.length === 0 && await pics(page).count() === 0, `starts off: zero issuer requests (${log.length}) and zero <img>`);
    ok(await page.locator('[data-picture-note]').count() === 0, 'no issuer footnote when pictures are off');
    await ctx.close();
  }
  {
    const { ctx, page, log } = await open(browser);
    await page.goto(url('/more'));
    const sw = page.getByRole('switch', { name: /Show real card pictures/ });
    await sw.waitFor();
    ok(await sw.getAttribute('aria-checked') === 'true', 'More: "Show real card pictures" is on by default');
    await sw.click();
    const base = log.length;
    await page.goto(url('/')); await page.getByText('My cards').first().waitFor(); await page.waitForTimeout(400);
    ok(await pics(page).count() === 0 && log.length === base, 'switching off removes pictures and sends no new requests');
    await page.goto(url('/add')); await page.getByText('Popular cards').waitFor();
    ok(await page.locator('[data-picture-note]').count() === 0, 'Add cards: no footnote when off');
    await ctx.close();
  }

  console.log('\n== Clean console / no unexpected external requests');
  ok(errors.length === 0, `no console errors / external requests${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' || ') : ''}`);
  await browser.close();
  finish();
})();
