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
const SERIF = font('@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2');
const SANS = font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
// Share image: navy velvet, champagne gold, serif headline (docs/BRAND.md). Fonts are embedded, nothing is fetched.
const og = `<html><head><style>
  @font-face{font-family:PPSerif;src:url(${SERIF}) format('woff2');font-weight:100 900}
  @font-face{font-family:PPSans;src:url(${SANS}) format('woff2');font-weight:100 900}
  body{margin:0;width:1200px;height:630px;font-family:PPSans,sans-serif;color:#F1ECE2;overflow:hidden;display:flex;align-items:center;
    background:radial-gradient(800px 520px at 8% 0%,rgba(201,164,92,.16),transparent 60%),radial-gradient(700px 600px at 100% 100%,#16264D,transparent 70%),#0B1426}
  .rule{position:absolute;left:88px;right:88px;bottom:56px;height:1px;background:linear-gradient(90deg,#C9A45C,rgba(201,164,92,0))}
  .l{padding:0 0 0 88px;width:640px;position:relative;z-index:1}
  .logo{display:flex;align-items:center;gap:18px;font-family:PPSerif;font-size:46px;font-weight:600;letter-spacing:-.01em}
  .logo img{width:72px;height:72px}
  h1{font-family:PPSerif;font-size:66px;line-height:1.04;letter-spacing:-.02em;margin:40px 0 24px;font-weight:500}
  h1 em{font-style:normal;color:#D8B66E}
  p{font-size:26px;color:#C9C2B4;margin:0;letter-spacing:.02em}
  .cards{position:relative;width:560px;height:630px;margin-left:-60px}
  .c{position:absolute;width:400px;aspect-ratio:1.586;border-radius:22px;box-shadow:0 50px 90px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.25);padding:28px 30px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;font-weight:600;font-size:24px}
  .chip{width:58px;height:44px;border-radius:9px;background:linear-gradient(135deg,#F6E2A4,#C9A24A)} .b{display:flex;justify-content:space-between;align-items:flex-end}
  .c1{left:70px;top:64px;transform:rotate(-10deg);background:linear-gradient(125deg,#F3D88E,#D4AA4F 46%,#9C7426);color:#161B26}
  .c2{left:120px;top:196px;transform:rotate(-2deg);background:linear-gradient(135deg,#1F5FAF,#0C2D63)}
  .c3{left:170px;top:328px;transform:rotate(7deg);background:linear-gradient(125deg,#3A3D44,#1C1E23 46%,#08090B)}
  i{font-style:italic;font-weight:800;font-size:32px}
</style></head><body>
  <div class="l"><div class="logo"><img src="${uri}">PerkPilot</div>
    <h1>Your cards, <em>flown right.</em></h1><p>Know which card to use. Never waste a perk.</p></div>
  <div class="cards"><div class="c c1">Amex<div class="chip"></div><div class="b">Gold<span style="font-size:18px;border:3px solid;padding:4px 8px;border-radius:6px">AMEX</span></div></div>
    <div class="c c2">Chase<div class="chip"></div><div class="b">Sapphire Preferred<i>VISA</i></div></div>
    <div class="c c3">Capital One<div class="chip"></div><div class="b">Venture X<i>VISA</i></div></div></div>
  <div class="rule"></div>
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
  await shoot(icon(512, 56, '#0B1426'), 512, 512, 'public/icons/maskable-512.png'); // safe zone padding for Android masks
  await shoot(icon(180, 0, '#0B1426'), 180, 180, 'public/icons/apple-touch-icon.png');
  await shoot(icon(32), 32, 32, 'public/icons/favicon-32.png');
  await shoot(og, 1200, 630, 'public/og-image.png');
  await b.close();
})();
