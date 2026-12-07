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
const og = `<html><head><style>
  body{margin:0;width:1200px;height:630px;font-family:-apple-system,Inter,'Segoe UI',Roboto,sans-serif;color:#fff;
    background:radial-gradient(900px 600px at 0% 0%,#5B54E8 0%,transparent 60%),linear-gradient(135deg,#312E81,#0B1020);display:flex;align-items:center;overflow:hidden}
  .l{padding:0 0 0 88px;width:640px} .logo{display:flex;align-items:center;gap:18px;font-size:44px;font-weight:700;letter-spacing:-.02em}
  .logo img{width:72px;height:72px} h1{font-size:62px;line-height:1.06;letter-spacing:-.03em;margin:44px 0 22px;font-weight:700}
  p{font-size:28px;color:#C7D2FE;margin:0}
  .cards{position:relative;width:560px;height:630px} .c{position:absolute;width:400px;aspect-ratio:1.586;border-radius:24px;box-shadow:0 40px 80px rgba(0,0,0,.45);padding:28px 30px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;font-weight:700;font-size:26px}
  .chip{width:60px;height:44px;border-radius:9px;background:linear-gradient(135deg,#F6E2A4,#C9A24A)} .b{display:flex;justify-content:space-between;align-items:flex-end}
  .c1{left:70px;top:70px;transform:rotate(-10deg);background:linear-gradient(125deg,#F3D88E,#D4AA4F 46%,#9C7426);color:#161B26}
  .c2{left:120px;top:200px;transform:rotate(-2deg);background:linear-gradient(135deg,#1F5FAF,#0C2D63)}
  .c3{left:170px;top:330px;transform:rotate(7deg);background:linear-gradient(125deg,#3A3D44,#1C1E23 46%,#08090B)}
  i{font-style:italic;font-weight:800;font-size:34px}
</style></head><body>
  <div class="l"><div class="logo"><img src="${uri}">Laabh</div>
    <h1>Which card to use — and reminders for your free money.</h1><p>Free · No sign-up · Stays on your device</p></div>
  <div class="cards"><div class="c c1">Amex<div class="chip"></div><div class="b">Gold<span style="font-size:18px;border:3px solid;padding:4px 8px;border-radius:6px">AMEX</span></div></div>
    <div class="c c2">Chase<div class="chip"></div><div class="b">Sapphire Preferred<i>VISA</i></div></div>
    <div class="c c3">Capital One<div class="chip"></div><div class="b">Venture X<i>VISA</i></div></div></div>
</body></html>`;

(async () => {
  let b; try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); }
  const shoot = async (html, w, h, out) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html); await p.waitForTimeout(100);
    await p.screenshot({ path: path.join(root, out), omitBackground: true });
    await p.close(); console.log('wrote', out);
  };
  await shoot(icon(192), 192, 192, 'public/icons/icon-192.png');
  await shoot(icon(512), 512, 512, 'public/icons/icon-512.png');
  await shoot(icon(512, 56, '#3730A3'), 512, 512, 'public/icons/maskable-512.png'); // safe zone padding for Android masks
  await shoot(icon(180, 0, '#3730A3'), 180, 180, 'public/icons/apple-touch-icon.png');
  await shoot(icon(32), 32, 32, 'public/icons/favicon-32.png');
  await shoot(og, 1200, 630, 'public/og-image.png');
  await b.close();
})();
