// The live site has sign-in switched on, which shows parts the other checks never see. This builds the app that way (or takes
// a finished build: `node e2e/signin-check.cjs --dist dist`), then opens every page signed out, with cards, and signed in.
// Nothing leaves this machine: the account server is a stand-in.
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const { launch, reporter, seed, RAVI } = require('./lib.cjs');
const root = path.join(__dirname, '..');
const { ok, finish } = reporter();

const at = process.argv.indexOf('--dist');
let dist = at > 0 ? path.resolve(process.argv[at + 1]) : '';
if (!dist) {
  dist = path.join(os.tmpdir(), 'perkpilot-signin-build');
  const r = spawnSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir'], { cwd: root, encoding: 'utf8', env: { ...process.env, VITE_SUPABASE_URL: 'https://example-project.supabase.co', VITE_SUPABASE_ANON_KEY: 'a.b.c' } });
  if (r.status !== 0) { console.log(r.stdout, r.stderr); process.exit(1); }
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, s) => {
  let f = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith(path.sep)) f += 'index.html';
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404).end(); return; }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }).end(fs.readFileSync(f));
});

// Every address in the app, read from the code so a new page can't be forgotten.
const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8'), reg = fs.readFileSync(path.join(root, 'src/features/tools/registry.ts'), 'utf8');
const FILL = { ':store': 'costco', ':category': 'groceries', '/card/:id': '/card/amex-gold', '/calculators/:id': '/calculators/tip', ':slug': 'snowball', '*': '/no-such-page' };
const ROUTES = [...new Set([...app.matchAll(/path="([^"]+)"/g), ...reg.matchAll(/path: '([^']+)'/g)].map(m => Object.entries(FILL).reduce((p, [k, v]) => p.replace(k, v), m[1])))];

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@example.com', email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: {}, user_metadata: {}, factors: [], created_at: '2026-01-01T00:00:00Z' };
const exp = Math.floor(Date.now() / 1000) + 86400;
const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp, aal: 'aal1', amr: [], role: 'authenticated' })}.c2ln`, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: exp, user };

(async () => {
  await new Promise(r => server.listen(0, r));
  const BASE = `http://localhost:${server.address().port}/`;
  const browser = await launch();
  async function open(how) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', serviceWorkers: 'block' });
    ctx.setDefaultTimeout(10000);
    if (how !== 'new here') await seed(ctx, { cardIds: RAVI });
    const calls = [];
    await ctx.route(u => u.origin !== new URL(BASE).origin, r => {
      const q = r.request(), u = new URL(q.url()), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      const send = (status, body) => r.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
      if (q.method() === 'OPTIONS') return send(200, {});
      if (!u.hostname.endsWith('.supabase.co')) return r.abort();
      calls.push(`${q.method()} ${u.pathname} ${q.postData() ?? ''}`);
      if (u.pathname.endsWith('/token')) return (q.postDataJSON()?.password === 'Correct-horse-9') ? send(200, session) : send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      if (u.pathname.endsWith('/signup')) return send(200, user);
      if (u.pathname.endsWith('/user')) return send(200, user);
      if (u.pathname.includes('/auth/')) return send(200, {});
      if (u.pathname.endsWith('/wallets') && q.method() === 'POST') return send(200, { updated_at: '2026-01-01T00:00:00Z' });
      return send(200, u.pathname.includes('/rpc/') ? false : []);
    });
    const page = await ctx.newPage(), crashes = [];
    page.on('pageerror', e => crashes.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && /React error|Error:|is not/.test(m.text())) crashes.push(m.text().slice(0, 160)); });
    return { ctx, page, crashes, calls };
  }
  const button = (page, name) => page.locator('#main ion-button').filter({ hasText: name }).first();
  const signIn = async page => {
    await page.goto(`${BASE}#/account`);
    await page.locator('input[name=email]').fill('test@example.com'); await page.locator('input[name=password]').fill('Correct-horse-9');
    await button(page, /^Sign in$/).click(); await page.getByText('Signed in as').waitFor();
  };

  await Promise.all(['new here', 'with cards', 'signed in'].map(async how => {
    const { ctx, page, crashes } = await open(how);
    if (how === 'signed in') { await signIn(page); ok(await page.getByRole('heading', { name: 'test@example.com' }).isVisible(), 'signing in shows My account'); }
    for (const r of ROUTES) {
      crashes.length = 0;
      await page.goto(`${BASE}#${r}`); await page.reload();
      const there = await page.locator('#main h1, #main h2').first().waitFor().then(() => true, () => false);
      await page.waitForTimeout(150);
      const broken = await page.getByText('This page didn’t load').count();
      ok(there && !broken && !crashes.length, `${how}: ${r} opens${crashes.length ? ` (${crashes[0]})` : ''}`);
    }
    await ctx.close();
  }));

  const { ctx, page, calls } = await open('new here');
  await page.goto(BASE);
  await button(page, 'Create an account').click();
  await page.locator('input[name=email]').fill('new@example.com'); await page.locator('input[name=password]').fill('Correct-horse-9');
  await page.locator('ion-checkbox').first().click({ position: { x: 12, y: 12 } });
  await button(page, 'Create my account').click(); await page.getByText('Check your email').waitFor();
  ok(calls.some(c => c.includes('/signup') && c.includes('new@example.com') && c.includes('Correct-horse-9')), 'create an account sends what was typed');
  await ctx.close();

  const f = await open('new here'); // a new visitor: the app sends at most one email a minute
  await f.page.goto(`${BASE}#/account`); await button(f.page, 'I forgot').click();
  await f.page.locator('input[name=email]').fill('test@example.com'); await button(f.page, 'Send me a link').click(); await f.page.getByText('Check your email').waitFor();
  ok(f.calls.some(c => c.includes('/recover') && c.includes('test@example.com')), 'forgot password sends what was typed');
  await f.ctx.close(); await browser.close(); server.close(); finish();
})().catch(e => { console.log('  FAIL', e); process.exit(1); });
