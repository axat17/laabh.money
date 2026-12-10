// Screenshots for docs/screenshots/v13-*.png (and quick visual review):  node e2e/shots.cjs [baseUrl] [outDir] [prefix] [pages,comma]
// Seeds the demo wallet (RAVI), stubs card pictures, shoots 390 and 1280 px in light and dark.
const { chromium } = require('playwright');
const path = require('path');
const { stubImages, seed, RAVI, launch } = require('./lib.cjs');
const BASE = (process.argv[2] || 'http://localhost:4173/').replace(/\/?$/, '/');
const OUT = process.argv[3] || path.join(__dirname, '..', 'docs', 'screenshots');
const PREFIX = process.argv[4] || 'v13';
const PAGES = {
  home: '/', which: '/which-card/store/Costco', compare: '/compare', trip: '/trip', card: '/card/chase-sapphire-preferred', add: '/add',
  free: '/free-money', more: '/more', debts: '/debts', admin: '/admin', calendar: '/calendar', whichempty: '/which-card',
};
(async () => {
  const only = process.argv[5] ? process.argv[5].split(',') : Object.keys(PAGES);
  const b = await launch();
  for (const [w, h, tag] of [[390, 844, 'mobile'], [1280, 800, 'desktop']]) for (const theme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: theme });
    stubImages(ctx);
    await ctx.addInitScript(t => { try { localStorage.setItem('perkpilot.theme', t); } catch {} }, theme);
    seed(ctx, { cardIds: RAVI });
    const page = await ctx.newPage();
    for (const name of only) {
      await page.goto(`${BASE}#${PAGES[name]}`); await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(OUT, `${PREFIX}-${name}-${tag}-${theme}.png`), fullPage: !!process.env.FULL });
    }
    await ctx.close();
  }
  await b.close();
})();
