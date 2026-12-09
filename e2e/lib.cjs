// Shared helpers for e2e/*-check.cjs. Uses the `playwright` devDependency.
// Browser: whatever `npx playwright install chromium` put in place (CI); falls back to the preinstalled /opt/pw-browsers build if present.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

// Card pictures come from the issuers' own hosts (scripts/images/hosts.ts). e2e never touches them: every such request is answered with a card-shaped PNG.
const SUFFIXES = [...fs.readFileSync(path.join(__dirname, '..', 'scripts', 'images', 'hosts.ts'), 'utf8').split('COMMONS_SUFFIXES')[0].matchAll(/'([a-z0-9.-]+\.[a-z]+)'/g)].map(m => m[1]);
const isIssuerHost = h => SUFFIXES.some(x => h === x || h.endsWith('.' + x));
const CARDS = [0, 1, 2, 3].map(i => fs.readFileSync(path.join(__dirname, 'fixtures', `card-${i}.png`)));
const imgLog = new WeakMap();
/** Answer every issuer-image request on this context with a card PNG (once per context). Returns the list of stubbed URLs. */
function stubImages(ctx, { fail = false } = {}) {
  if (imgLog.has(ctx)) return imgLog.get(ctx);
  const log = []; imgLog.set(ctx, log);
  ctx.route(u => isIssuerHost(u.hostname), r => {
    const url = r.request().url(); log.push(url);
    if (fail) return r.fulfill({ status: 404, body: '' });
    let h = 0; for (const c of url) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return r.fulfill({ status: 200, contentType: 'image/png', body: CARDS[h % CARDS.length] });
  });
  return log;
}
const isIssuerImage = r => { try { return r.resourceType() === 'image' && isIssuerHost(new URL(r.url()).hostname); } catch { return false; } };

async function launch() {
  try { return await chromium.launch(); } catch (e) {
    const p = '/opt/pw-browsers/chromium';
    if (fs.existsSync(p)) return chromium.launch({ executablePath: p });
    throw e;
  }
}
const baseUrl = () => (process.argv.find(a => a.startsWith('http')) || 'http://localhost:4173/').replace(/\/?$/, '/');
function reporter() {
  const fails = [];
  const ok = (cond, msg) => { if (!cond) { fails.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
  const finish = () => { console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED'); process.exit(fails.length ? 1 : 0); };
  return { fails, ok, finish };
}
/** Collect console errors, page errors and any request that leaves the local server. */
function watch(page, errors, base) {
  const origin = new URL(base).origin;
  stubImages(page.context());
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:') && !isIssuerImage(r)) errors.push(`external request: ${u}`); });
}
/** A wallet saved straight into localStorage (key perkpilot.v1) before the app boots. */
const seed = (ctx, wallet) => ctx.addInitScript(w => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('perkpilot.v1', JSON.stringify(w)); sessionStorage.setItem('seeded', '1'); } } catch { /* opaque frame (about:blank / data:) */ } }, { v: 1, ...wallet });
const RAVI = ['amex-platinum', 'amex-gold', 'chase-sapphire-preferred', 'chase-freedom-unlimited'];
module.exports = { stubImages, isIssuerHost, isIssuerImage, launch, baseUrl, reporter, watch, seed, RAVI };
