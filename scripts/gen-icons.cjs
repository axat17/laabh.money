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
// Share image: white, serif headline with burgundy "Every time.", yellow plane tile (docs/BRAND-V2.md v3). Fonts are embedded, nothing is fetched.
const og = `<html><head><style>
  @font-face{font-family:PPSerif;src:url(${SERIF}) format('woff2');font-weight:600}
  @font-face{font-family:PPSans;src:url(${SANS}) format('woff2');font-weight:100 900}
  body{margin:0;width:1200px;height:630px;font-family:PPSans,sans-serif;color:#1D1D1F;overflow:hidden;display:flex;align-items:center;background:#fff}
  .l{padding:0 0 0 88px;width:660px}
  .logo{display:flex;align-items:center;gap:18px;font-family:PPSerif;font-size:46px;font-weight:600}
  .logo img{width:72px;height:72px}.logo b{color:#7B1E3A;font-weight:600}
  h1{font-family:PPSerif;font-size:68px;line-height:1.06;margin:40px 0 24px;font-weight:600}
  h1 em{font-style:normal;color:#7B1E3A}
  p{font-size:26px;color:#6E6E73;margin:0}
  .r{flex:1;height:630px;background:#F5F5F7;position:relative}
  .c{position:absolute;width:380px;aspect-ratio:1.586;border-radius:20px;padding:28px 30px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;font-weight:600;font-size:24px;box-shadow:0 8px 24px rgba(0,0,0,.08)}
  .c1{left:70px;top:60px;transform:rotate(-8deg);background:#fff;color:#1D1D1F;border:1px solid #D2D2D7}
  .c2{left:110px;top:210px;transform:rotate(-1deg);background:#1D1D1F;color:#fff}
  .c3{left:150px;top:360px;transform:rotate(6deg);background:#7B1E3A;color:#fff}
  .dot{display:inline-block;width:14px;height:14px;border-radius:7px;background:#FFC83D}
</style></head><body>
  <div class="l"><div class="logo"><img src="${uri}">Perk<b>Pilot</b></div>
    <h1>Right card. <em>Every time.</em></h1><p>Know which card to use. Never waste a perk.</p></div>
  <div class="r"><div class="c c1">Amex<span>Gold</span></div><div class="c c2">Chase<span>Sapphire Preferred</span></div><div class="c c3"><span><i class="dot"></i></span>Capital One<span>Venture X</span></div></div>
</body></html>`;

// Plane only (transparent) for Android adaptive-icon foregrounds; and a centred logo on a flat colour for splash screens.
const plane = fs.readFileSync(path.join(root, 'public/icons/icon.svg'), 'utf8').replace(/<rect[^>]*\/>/, '');
const planeUri = 'data:image/svg+xml;base64,' + Buffer.from(plane).toString('base64');
const fg = size => `<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;display:grid;place-items:center"><img src="${planeUri}" style="width:${size * 0.62}px;height:${size * 0.62}px"></div></body></html>`;
const roundIcon = size => `<html><body style="margin:0;background:transparent"><img src="${uri}" style="width:${size}px;height:${size}px;border-radius:50%;clip-path:circle(50%)"></body></html>`;
const splash = (w, h, bg) => `<html><body style="margin:0;background:${bg};width:${w}px;height:${h}px;display:grid;place-items:center"><img src="${uri}" style="width:${Math.round(Math.min(w, h) * 0.26)}px"></body></html>`;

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
  await shoot(icon(512, 56, '#7B1E3A'), 512, 512, 'public/icons/maskable-512.png'); // safe zone padding for Android masks
  await shoot(icon(180, 0, '#7B1E3A'), 180, 180, 'public/icons/apple-touch-icon.png');
  await shoot(icon(32), 32, 32, 'public/icons/favicon-32.png');
  await shoot(og, 1200, 630, 'public/og-image.png');
  // Whiter apple-touch icon is not allowed (iOS fills transparency black), so the tile is full-bleed burgundy above.
  const R = 'android/app/src/main/res/';
  for (const [d, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
    await shoot(icon(px), px, px, `${R}mipmap-${d}/ic_launcher.png`);
    await shoot(roundIcon(px), px, px, `${R}mipmap-${d}/ic_launcher_round.png`);
    const f = px * 2.25; await shoot(fg(f), f, f, `${R}mipmap-${d}/ic_launcher_foreground.png`);
  }
  for (const [d, w, h] of [['port-mdpi', 320, 480], ['port-hdpi', 480, 800], ['port-xhdpi', 720, 1280], ['port-xxhdpi', 960, 1600], ['port-xxxhdpi', 1280, 1920], ['land-mdpi', 480, 320], ['land-hdpi', 800, 480], ['land-xhdpi', 1280, 720], ['land-xxhdpi', 1600, 960], ['land-xxxhdpi', 1920, 1280]])
    await shoot(splash(w, h, '#FFFFFF'), w, h, `${R}drawable-${d}/splash.png`);
  await shoot(splash(480, 320, '#FFFFFF'), 480, 320, `${R}drawable/splash.png`);
  const I = 'ios/App/App/Assets.xcassets/';
  await shoot(icon(1024, 0, '#7B1E3A'), 1024, 1024, `${I}AppIcon.appiconset/AppIcon-512@2x.png`);
  for (const n of ['', '-1', '-2']) await shoot(splash(2732, 2732, '#FFFFFF'), 2732, 2732, `${I}Splash.imageset/splash-2732x2732${n}.png`);
  await b.close();
})();
