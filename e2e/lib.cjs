// Shared helpers for e2e/*-check.cjs. Uses the `playwright` devDependency.
// Browser: whatever `npx playwright install chromium` put in place (CI); falls back to the preinstalled /opt/pw-browsers build if present.
const fs = require('fs');
const { chromium } = require('playwright');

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
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) errors.push(`external request: ${u}`); });
}
/** A wallet saved straight into localStorage (key perkpilot.v1) before the app boots. */
const seed = (ctx, wallet) => ctx.addInitScript(w => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('perkpilot.v1', JSON.stringify(w)); sessionStorage.setItem('seeded', '1'); } } catch { /* opaque frame (about:blank / data:) */ } }, { v: 1, ...wallet });
const RAVI = ['amex-platinum', 'amex-gold', 'chase-sapphire-preferred', 'chase-freedom-unlimited'];
module.exports = { launch, baseUrl, reporter, watch, seed, RAVI };
