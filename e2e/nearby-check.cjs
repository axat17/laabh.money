// Near me v2: list first, no third-party requests before the tap, "Show map" lazy-loads MapLibre and tiles (stubbed here, no real network),
// favourites add/remove, "Get the app" on the web, a11y, 320px. Run: npm run e2e  (writes docs/screenshots/v8-*.png with --shots)
const fs = require('fs');
const path = require('path');
const { launch, baseUrl, reporter, seed, RAVI } = require('./lib.cjs');
const BASE = baseUrl();
const SHOTS = process.argv.includes('--shots');
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { ok, finish } = reporter();
const TILE_HOST = 'tiles.openfreemap.org'; // the ONLY third-party host allowed, and only after "Show map" is tapped
const OVERPASS = /overpass|\.supabase\.co$/;

const OSM = { elements: [
  { type: 'node', id: 1, lat: 40.7131, lon: -74.0062, tags: { shop: 'wholesale', name: 'Costco Wholesale', brand: 'Costco' } },
  { type: 'node', id: 2, lat: 40.7122, lon: -74.0071, tags: { shop: 'supermarket', name: "Trader Joe's" } },
  { type: 'node', id: 3, lat: 40.7139, lon: -74.0049, tags: { amenity: 'cafe', name: 'Corner Cafe' } },
] };
const STYLE = { version: 8, name: 'e2e', sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#F5F5F7' } }] };

async function axe(page, label) {
  await page.mouse.move(0, 400); // buttons are paler under the pointer
  await page.addScriptTag({ content: AXE });
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' }); // never sample a half-faded colour
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
  const bad = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical'); if (process.env.AXE_DEBUG) bad.forEach(v => v.nodes.forEach(n => console.log(JSON.stringify(n.any[0] && n.any[0].data))));
  ok(bad.length === 0, `axe ${label}${bad.length ? ': ' + bad.map(v => `${v.id} (${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')})`).join('; ') : ''}`);
}

(async () => {
  const browser = await launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }).catch(() => launch());
  for (const [width, height, colorScheme] of [[390, 844, 'light'], [320, 640, 'light'], [1280, 800, 'dark']]) {
    console.log(`\n== ${width}px ${colorScheme}`);
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1, geolocation: { latitude: 40.7128, longitude: -74.006 }, permissions: ['geolocation'] });
    await seed(ctx, { cardIds: RAVI });
    const errors = []; const external = []; let tapped = false; let tilesBeforeTap = 0;
    await ctx.route(u => OVERPASS.test(u.hostname) || u.pathname.endsWith('/functions/v1/nearby'), r => r.fulfill({ json: OSM, headers: { 'access-control-allow-origin': '*' } }));
    await ctx.route(u => u.hostname === TILE_HOST, r => { if (!tapped) tilesBeforeTap++; const u = r.request().url(); return u.includes('/styles/') ? r.fulfill({ json: STYLE }) : r.fulfill({ status: 204, body: '' }); });
    const page = await ctx.newPage();
    const origin = new URL(BASE).origin;
    page.on('console', m => { if (m.type() === 'error' && !/WebGL|webgl|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', e => { if (!/WebGL|webgl/i.test(e.message)) errors.push(e.message); });
    page.on('request', r => { const u = new URL(r.url()); if (u.origin !== origin && !/^(data|blob):/.test(r.url())) external.push({ host: u.hostname, tapped }); });

    await page.goto(`${BASE}#/near-me`);
    await page.getByRole('button', { name: 'Find stores near me' }).first().waitFor();
    ok(external.length === 0, `${width}: no third-party request on page load`);
    await page.getByRole('button', { name: 'Find stores near me' }).first().click();
    await page.getByText('3 stores near you').waitFor();
    ok(await page.getByLabel('Stores near you').isVisible(), `${width}: list view shown first`);
    ok(external.every(e => OVERPASS.test(e.host)), `${width}: before "Show map" only the store lookup left the page (${[...new Set(external.map(e => e.host))].join(', ')})`);
    ok(await page.getByText('Show map').count() > 0 && await page.locator('[data-testid=nearby-map]').count() === 0, `${width}: map not loaded before the tap`);
    // favourite from the list
    await page.getByRole('button', { name: 'Remind me here: Costco Wholesale' }).click();
    await page.getByRole('button', { name: /Saved. Remove: Costco/ }).waitFor();
    await axe(page, `${width} near-me list`);
    // map
    tapped = true;
    await page.getByRole('button', { name: /Show map/ }).click();
    await page.locator('[data-testid=nearby-map]').waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    ok(tilesBeforeTap === 0, `${width}: no tile-host request before the tap`);
    ok(external.some(e => e.host === TILE_HOST && e.tapped) , `${width}: tile host requested after the tap`);
    ok(external.every(e => OVERPASS.test(e.host) || e.host === TILE_HOST), `${width}: no other third-party hosts (${[...new Set(external.map(e => e.host))].join(', ')})`);
    ok(await page.getByText(/© OpenMapTiles © OpenStreetMap contributors/).isVisible(), `${width}: map attribution shown`);
    await page.locator('[data-testid=nearby-map]').scrollIntoViewIfNeeded(); await page.waitForTimeout(2500);
    if (SHOTS && width === 390) await page.locator('[data-testid=nearby-map]').screenshot({ path: path.join(OUT, 'v8-near-me-map-mobile.png') });
    const pin = page.getByRole('button', { name: /^Corner Cafe.*Open details/ });
    if (await pin.count()) {
      await pin.focus(); await page.keyboard.press('Enter');
      await page.locator('ion-modal').getByText(/Use your|card match/).waitFor();
      ok(true, `${width}: pin is keyboard-reachable and opens the store sheet`);
      if (SHOTS && width === 390) await page.screenshot({ path: path.join(OUT, 'v8-near-me-map-pin-mobile.png') });
      await page.getByRole('button', { name: 'Remind me here: Corner Cafe' }).click();
      await page.getByRole('button', { name: 'Close' }).click();
      await page.locator('ion-modal').waitFor({ state: 'hidden' });
    } else ok(false, `${width}: pins rendered (WebGL unavailable?)`);
    if (SHOTS && width === 1280) await page.screenshot({ path: path.join(OUT, 'v8-near-me-map-desktop-dark.png') });
    await axe(page, `${width} near-me map`);
    await page.locator('ion-segment-button', { hasText: 'List' }).click();
    ok(await page.getByLabel('Stores near you').isVisible(), `${width}: toggle back to the list`);
    ok(await page.evaluate(() => (m => innerWidth + Math.max(0, m.scrollWidth - m.clientWidth))(document.querySelector('#main')) <= window.innerWidth), `${width}: no horizontal scroll on Near me`);

    // Store alerts on the web
    await page.goto(`${BASE}#/alerts`);
    await page.getByText('Alerts need the PerkPilot app').waitFor();
    ok(await page.getByRole('switch', { name: 'Store alerts' }).isDisabled(), `${width}: web switch is off and disabled`);
    ok(await page.getByText('Favourite stores (2 of 15)').isVisible(), `${width}: two favourites saved from Near me`);
    await page.getByRole('button', { name: 'Remove Costco' }).click();
    await page.getByText('Favourite stores (1 of 15)').waitFor();
    ok(await page.evaluate(() => (m => innerWidth + Math.max(0, m.scrollWidth - m.clientWidth))(document.querySelector('#main')) <= window.innerWidth), `${width}: no horizontal scroll on Store alerts`);
    if (SHOTS && width === 390) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: path.join(OUT, 'v8-store-alerts-mobile.png') }); }
    await axe(page, `${width} store alerts`);
    ok(errors.length === 0, `${width}: no console errors${errors.length ? ': ' + errors.slice(0, 3).join(' || ') : ''}`);
    await ctx.close();
  }
  await browser.close();
  finish();
})();
