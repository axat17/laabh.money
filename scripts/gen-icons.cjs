// Generates PNG app icons + the share image from public/icons/icon.svg using Playwright's Chromium.
//   node scripts/gen-icons.cjs     (writes public/icons/*.png and public/og-image.png; commit the results)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const svg = fs.readFileSync(path.join(root, 'public/icons/icon.svg'), 'utf8');
const uri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

const icon = (size, pad = 0, bg = 'transparent') => `<html><body style="margin:0;background:${bg}"><div style="width:${size}px;height:${size}px;display:grid;place-items:center">
  <img src="${uri}" style="width:${size - pad * 2}px;height:${size - pad * 2}px"></div></body></html>`;
const font = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'node_modules', f)).toString('base64');
const SERIF = font('@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff2');
const SANS = font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
// Share image: flat Harbor Teal, ivory serif headline, one copper highlight (docs/BRAND-V2.md). Fonts are embedded, nothing is fetched.
const og = `<html><head><style>
  @font-face{font-family:PPSerif;src:url(${SERIF}) format('woff2');font-weight:600}
  @font-face{font-family:PPSans;src:url(${SANS}) format('woff2');font-weight:100 900}
  body{margin:0;width:1200px;height:630px;font-family:PPSans,sans-serif;color:#FAF6EE;overflow:hidden;display:flex;align-items:center;background:#0F3D3E}
  .l{padding:0 0 0 88px;width:640px}
  .logo{display:flex;align-items:center;gap:18px;font-family:PPSerif;font-size:46px;font-weight:600}
  .logo img{width:72px;height:72px;border-radius:16px}
  h1{font-family:PPSerif;font-size:68px;line-height:1.06;margin:40px 0 24px;font-weight:600}
  h1 em{font-style:normal;color:#E09A4A}
  p{font-size:26px;color:#C9D6D2;margin:0}
  .cards{position:relative;width:560px;height:630px;margin-left:-40px}
  .c{position:absolute;width:380px;aspect-ratio:1.586;border-radius:20px;padding:28px 30px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;font-weight:600;font-size:24px}
  .c1{left:70px;top:70px;transform:rotate(-8deg);background:#C27A2C;color:#14201F}
  .c2{left:120px;top:210px;transform:rotate(-1deg);background:#F2EBDD;color:#14201F}
  .c3{left:170px;top:350px;transform:rotate(6deg);background:#16595A;color:#FAF6EE;box-shadow:0 0 0 2px #3FA9A0 inset}
</style></head><body>
  <div class="l"><div class="logo"><img src="${uri}">PerkPilot</div>
    <h1>Your cards, <em>used right.</em></h1><p>Know which card to use. Never waste a perk.</p></div>
  <div class="cards"><div class="c c1">Amex<span>Gold</span></div><div class="c c2">Chase<span>Sapphire Preferred</span></div><div class="c c3">Capital One<span>Venture X</span></div></div>
</body></html>`;

(async () => {
  let b; try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); }
  const shoot = async (html, w, h, out) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(root, out), omitBackground: true });
    await p.close(); console.log('wrote', out);
  };
  await shoot(icon(192), 192, 192, 'public/icons/icon-192.png');
  await shoot(icon(512), 512, 512, 'public/icons/icon-512.png');
  await shoot(icon(512, 56, '#0F3D3E'), 512, 512, 'public/icons/maskable-512.png'); // safe zone padding for Android masks
  await shoot(icon(180, 0, '#0F3D3E'), 180, 180, 'public/icons/apple-touch-icon.png');
  await shoot(icon(32), 32, 32, 'public/icons/favicon-32.png');
  await shoot(og, 1200, 630, 'public/og-image.png');
  await b.close();
})();
