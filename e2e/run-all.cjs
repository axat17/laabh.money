// Runs every e2e/*-check.cjs against a local preview server (starts one on :4173 if none is running).
// Usage: npm run e2e [-- --shots]
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const BASE = 'http://localhost:4173/';
const up = () => fetch(BASE).then(r => r.ok, () => false);

(async () => {
  let server = null;
  if (!(await up())) {
    server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { cwd: path.join(__dirname, '..'), stdio: 'ignore', detached: true });
    for (let i = 0; i < 60 && !(await up()); i++) await new Promise(r => setTimeout(r, 250));
  }
  let failed = 0;
  for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('-check.cjs')).sort()) {
    console.log(`\n##### ${f}`);
    const r = spawnSync('node', [path.join(__dirname, f), BASE, ...process.argv.slice(2)], { stdio: 'inherit' });
    if (r.status !== 0) failed++;
  }
  if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
  console.log(failed ? `\n${failed} e2e file(s) FAILED` : '\nAll e2e files passed');
  process.exit(failed ? 1 : 0);
})();
