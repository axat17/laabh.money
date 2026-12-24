// Cards are shown with a small bank logo: never a picture from a bank's website, never a card-size tile.
const { launch, baseUrl, reporter, watch, seed } = require('./lib.cjs');
const BASE = baseUrl(), { ok, finish } = reporter();
const CARDS = ['chase-sapphire-preferred', 'chase-freedom-unlimited', 'amex-blue-cash-preferred', 'citi-double-cash', 'apple-card'];
(async () => {
  const browser = await launch(), errors = [];
  await Promise.all([[320, 700], [390, 844], [1280, 800]].map(async ([width, height]) => {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await seed(ctx, { cardIds: CARDS });
    const page = await ctx.newPage(); watch(page, errors, BASE);
    for (const p of ['/', '/add', '/card/chase-sapphire-preferred', '/which-card/dining', '/compare', '/add-next', '/welcome']) {
      await page.goto(`${BASE}#${p}`);
      const logos = page.locator('#main [data-card-logo]');
      await logos.first().waitFor({ timeout: 10000 });
      const r = await page.evaluate(() => ({ img: document.querySelectorAll('#main img').length, max: Math.max(...[...document.querySelectorAll('[data-card-logo]')].map(e => e.getBoundingClientRect().width)), wide: (m => innerWidth + Math.max(0, m.scrollWidth - m.clientWidth))(document.querySelector('#main')) - innerWidth }));
      ok(r.img === 0 && r.max <= 56 && r.wide <= 0, `${width}: ${p} shows small logos, no pictures, fits the screen (${JSON.stringify(r)})`);
      if (p === '/') {
        const h = await page.getByRole('list', { name: 'My cards' }).evaluate(e => e.getBoundingClientRect().height);
        ok(h <= 420, `${width}: the My cards list stays short (${Math.round(h)}px)`);
      }
    }
    await ctx.close();
  }));
  ok(errors.length === 0, `no console errors / outside requests ${[...new Set(errors)].slice(0, 5).join(' || ')}`);
  await browser.close(); finish();
})();
