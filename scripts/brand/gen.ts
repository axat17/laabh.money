// Draws every logo / icon file from the single vector mark in src/components/logoMark.ts (brand v4, docs/BRAND-V2.md).
//   npm run gen:icons        writes SVGs (public/, public/brand/) and PNGs (PWA, apple-touch, favicon, og-image, Android, iOS, assets/)
// PNGs are rendered with Playwright's Chromium; fonts are embedded from node_modules, nothing is fetched.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { DARK, GOLD, GOLD_TEXT, IVORY, LIGHT, NAVY, markElements, markSimple, type MarkColors } from '../../src/components/logoMark';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = (p: string, data: string | Buffer) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), data); console.log('wrote', p); };
const svg = (w: number, h: number, vb: string, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${inner}</svg>\n`;
const font = (f: string) => 'data:font/woff2;base64,' + readFileSync(join(root, 'node_modules', f)).toString('base64');
const SERIF = font('@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff2');
const SANS = font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
const FAMILY = "'Inter Variable', Inter, 'Helvetica Neue', Arial, sans-serif";

/** The mark centred and scaled inside a 512 box (the mark's own bounds are x 40..492, y 62..486). */
const fit = (inner: string, scale: number) => `<g transform="translate(256 256) scale(${scale}) translate(-266 -274)">${inner}</g>`;
const tile = (inner: string, rx = 112) => `<rect width="512" height="512" rx="${rx}" fill="${NAVY}"/>${inner}`;

// ------------------------------------------------------------------ SVG files
const wordmark = (perk: string, pilot: string, x: number) =>
  `<text x="${x}" y="206" font-family="${FAMILY}" font-weight="700" font-size="150" letter-spacing="-4" fill="${perk}">Perk<tspan fill="${pilot}">Pilot</tspan></text>`;
const tagline = (fill: string, x: number) =>
  `<text x="${x}" y="262" font-family="${FAMILY}" font-style="italic" font-weight="500" font-size="34" letter-spacing=".5" fill="${fill}">The right card. Right where you are.</text>`;
const lockup = (c: MarkColors, perk: string, pilot: string, tag: string, withTag = true) =>
  svg(1240, 300, '0 0 1240 300', `<g transform="translate(0 6) scale(.56)">${markElements(c)}</g>${wordmark(perk, pilot, 300)}${withTag ? tagline(tag, 304) : ''}`);

out('public/brand/logo-lockup.svg', lockup(LIGHT, NAVY, GOLD_TEXT, NAVY));
out('public/brand/logo-lockup-dark.svg', lockup(DARK, IVORY, GOLD, IVORY));
out('public/brand/logo-mark.svg', svg(512, 512, '0 0 512 512', markElements(LIGHT)));
out('public/brand/logo-mark-dark.svg', svg(512, 512, '0 0 512 512', markElements(DARK)));
const appIcon = svg(512, 512, '0 0 512 512', tile(fit(markElements(DARK), 0.78)));
out('public/icons/icon.svg', appIcon);
out('public/favicon.svg', svg(64, 64, '0 0 512 512', tile(fit(markSimple(DARK), 0.84), 120)));

// ------------------------------------------------------------------ PNG files
const page = (w: number, h: number, body: string, bg = 'transparent', extra = '') => `<html><head><style>@font-face{font-family:PPSerif;src:url(${SERIF}) format('woff2');font-weight:600}@font-face{font-family:PPSans;src:url(${SANS}) format('woff2');font-weight:100 900}${extra}</style></head><body style="margin:0;background:${bg};width:${w}px;height:${h}px;overflow:hidden">${body}</body></html>`;
const img = (s: string, w: number, h = w) => `<img src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}" style="display:block;width:${w}px;height:${h}px">`;
/** square, full-bleed navy with the mark at `scale` of the box (maskable / store icons: no rounded corners, the OS masks them) */
const bleed = (size: number, scale: number) => img(svg(512, 512, '0 0 512 512', `<rect width="512" height="512" fill="${NAVY}"/>${fit(markElements(DARK), scale)}`), size);
const rounded = (size: number) => img(appIcon, size);
const roundIcon = (size: number) => `<div style="width:${size}px;height:${size}px;border-radius:50%;overflow:hidden">${bleed(size, 0.7)}</div>`;
const fgOnly = (size: number) => img(svg(512, 512, '0 0 512 512', fit(markElements(DARK), 0.62)), size);
const splash = (w: number, h: number) => `<div style="width:${w}px;height:${h}px;background:${NAVY};display:grid;place-items:center">${img(svg(512, 512, '0 0 512 512', markElements(DARK)), Math.round(Math.min(w, h) * 0.3))}</div>`;

const og = page(1200, 630, `
  <div style="display:flex;align-items:center;height:630px;background:${IVORY};font-family:PPSans,sans-serif;color:${NAVY}">
    <div style="width:700px;padding-left:80px">
      <div style="display:flex;align-items:center;gap:20px">${img(svg(512, 512, '0 0 512 512', markElements(LIGHT)), 88)}<span style="font-size:58px;font-weight:700;letter-spacing:-2px">Perk<span style="color:${GOLD_TEXT}">Pilot</span></span></div>
      <h1 style="font-family:PPSerif,serif;font-size:66px;line-height:1.08;margin:40px 0 20px;font-weight:600">The right card.<br><span style="color:${GOLD_TEXT}">Right where you are.</span></h1>
      <p style="font-size:26px;color:#5B677A;margin:0">Know which card to use. Never waste free money.</p>
    </div>
    <div style="flex:1;height:630px;background:${NAVY};position:relative">
      ${[['Amex', 'Gold', '#D7B57E', NAVY, 50, 70, -8], ['Chase', 'Sapphire Preferred', '#F9F5E8', NAVY, 100, 230, -1], ['Capital One', 'Venture X', '#162646', IVORY, 150, 390, 6]]
        .map(([a, b, bg, fg, l, t, r]) => `<div style="position:absolute;left:${l}px;top:${t}px;width:330px;aspect-ratio:1.586;border-radius:20px;padding:26px 28px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;font-weight:600;font-size:24px;background:${bg};color:${fg};transform:rotate(${r}deg);box-shadow:0 10px 30px rgba(0,0,0,.35)"><span>${a}</span><span>${b}</span></div>`).join('')}
    </div>
  </div>`);

(async () => {
  let b;
  try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); }
  const shoot = async (html: string, w: number, h: number, file: string, transparent = true) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(120);
    out(file, await p.screenshot({ omitBackground: transparent })); await p.close();
  };
  await shoot(page(192, 192, rounded(192)), 192, 192, 'public/icons/icon-192.png');
  await shoot(page(512, 512, rounded(512)), 512, 512, 'public/icons/icon-512.png');
  await shoot(page(512, 512, bleed(512, 0.66)), 512, 512, 'public/icons/maskable-512.png', false); // inside the 80% safe zone
  await shoot(page(180, 180, bleed(180, 0.78)), 180, 180, 'public/icons/apple-touch-icon.png', false); // iOS fills transparency black, so full-bleed
  await shoot(page(32, 32, img(readFileSync(join(root, 'public/favicon.svg'), 'utf8'), 32)), 32, 32, 'public/icons/favicon-32.png');
  await shoot(og, 1200, 630, 'public/og-image.png', false);
  const R = 'android/app/src/main/res/';
  for (const [d, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]] as const) {
    await shoot(page(px, px, rounded(px)), px, px, `${R}mipmap-${d}/ic_launcher.png`);
    await shoot(page(px, px, roundIcon(px)), px, px, `${R}mipmap-${d}/ic_launcher_round.png`);
    const f = Math.round(px * 2.25); await shoot(page(f, f, fgOnly(f)), f, f, `${R}mipmap-${d}/ic_launcher_foreground.png`);
  }
  for (const [d, w, h] of [['port-mdpi', 320, 480], ['port-hdpi', 480, 800], ['port-xhdpi', 720, 1280], ['port-xxhdpi', 960, 1600], ['port-xxxhdpi', 1280, 1920], ['land-mdpi', 480, 320], ['land-hdpi', 800, 480], ['land-xhdpi', 1280, 720], ['land-xxhdpi', 1600, 960], ['land-xxxhdpi', 1920, 1280]] as const)
    await shoot(page(w, h, splash(w, h)), w, h, `${R}drawable-${d}/splash.png`, false);
  await shoot(page(480, 320, splash(480, 320)), 480, 320, `${R}drawable/splash.png`, false);
  writeFileSync(join(root, R, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${NAVY}</color>\n</resources>\n`);
  const I = 'ios/App/App/Assets.xcassets/';
  await shoot(page(1024, 1024, bleed(1024, 0.78)), 1024, 1024, `${I}AppIcon.appiconset/AppIcon-512@2x.png`, false);
  for (const n of ['', '-1', '-2']) await shoot(page(2732, 2732, splash(2732, 2732)), 2732, 2732, `${I}Splash.imageset/splash-2732x2732${n}.png`, false);
  // Source art for `npx @capacitor/assets generate` (and for the stores): see docs/NATIVE-APPS.md
  await shoot(page(1024, 1024, bleed(1024, 0.78)), 1024, 1024, 'assets/icon-only.png', false);
  await shoot(page(1024, 1024, fgOnly(1024)), 1024, 1024, 'assets/icon-foreground.png');
  await shoot(page(1024, 1024, `<div style="width:1024px;height:1024px;background:${NAVY}"></div>`), 1024, 1024, 'assets/icon-background.png', false);
  await shoot(page(2732, 2732, splash(2732, 2732)), 2732, 2732, 'assets/splash.png', false);
  await shoot(page(2732, 2732, splash(2732, 2732)), 2732, 2732, 'assets/splash-dark.png', false);
  await b.close();
})();
