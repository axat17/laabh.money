// Draws every logo / icon file from the single vector mark in src/components/logoMark.ts (brand v5, docs/BRAND-V2.md).
//   npm run gen:icons        writes SVGs (public/, public/brand/) and PNGs (PWA, apple-touch, favicon, og-image, Android, iOS, assets/)
// PNGs are rendered with Playwright's Chromium; the font is embedded from node_modules, nothing is fetched.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { BLUE, BLUE_DARK, INK, WHITE, P_CENTER, markElements } from '../../src/components/logoMark';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = (p: string, data: string | Buffer) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), data); console.log('wrote', p); };
const svg = (w: number, h: number, vb: string, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${inner}</svg>\n`;
const font = (f: string) => 'data:font/woff2;base64,' + readFileSync(join(root, 'node_modules', f)).toString('base64');
const SANS = font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
const FAMILY = "'Inter Variable', Inter, 'Helvetica Neue', Arial, sans-serif";

/** The mark centred and scaled inside a 512 box. */
const fit = (inner: string, scale: number) => `<g transform="translate(256 256) scale(${scale}) translate(${-P_CENTER[0]} ${-P_CENTER[1]})">${inner}</g>`;
const tile = (inner: string, rx = 112) => `<rect width="512" height="512" rx="${rx}" fill="${BLUE}"/>${inner}`;

// ------------------------------------------------------------------ SVG files
const wordmark = (fill: string, x: number) =>
  `<text x="${x}" y="206" font-family="${FAMILY}" font-weight="700" font-size="150" letter-spacing="-4" fill="${fill}">PerkPilot</text>`;
const tagline = (fill: string, x: number) =>
  `<text x="${x}" y="262" font-family="${FAMILY}" font-weight="500" font-size="34" fill="${fill}">Make every swipe count.</text>`;
const lockup = (mark: string, word: string, tag: string, withTag = true) =>
  svg(1000, 300, '0 0 1000 300', `<g transform="translate(0 6) scale(.56)">${markElements(mark)}</g>${wordmark(word, 300)}${withTag ? tagline(tag, 304) : ''}`);

out('public/brand/logo-lockup.svg', lockup(BLUE, INK, '#596273'));
out('public/brand/logo-lockup-dark.svg', lockup(BLUE_DARK, '#F4F4F5', '#A1A1AA'));
out('public/brand/logo-mark.svg', svg(512, 512, '0 0 512 512', markElements(BLUE)));
out('public/brand/logo-mark-dark.svg', svg(512, 512, '0 0 512 512', markElements(BLUE_DARK)));
const appIcon = svg(512, 512, '0 0 512 512', tile(fit(markElements(WHITE), 0.78)));
out('public/icons/icon.svg', appIcon);
out('public/favicon.svg', svg(64, 64, '0 0 512 512', tile(fit(markElements(WHITE), 0.84), 120)));

// ------------------------------------------------------------------ PNG files
const page = (w: number, h: number, body: string, bg = 'transparent', extra = '') => `<html><head><style>@font-face{font-family:PPSans;src:url(${SANS}) format('woff2');font-weight:100 900}${extra}</style></head><body style="margin:0;background:${bg};width:${w}px;height:${h}px;overflow:hidden">${body}</body></html>`;
const img = (s: string, w: number, h = w) => `<img src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}" style="display:block;width:${w}px;height:${h}px">`;
/** square, full-bleed blue with the mark at `scale` of the box (maskable / store icons: no rounded corners, the OS masks them) */
const bleed = (size: number, scale: number) => img(svg(512, 512, '0 0 512 512', `<rect width="512" height="512" fill="${BLUE}"/>${fit(markElements(WHITE), scale)}`), size);
const rounded = (size: number) => img(appIcon, size);
const roundIcon = (size: number) => `<div style="width:${size}px;height:${size}px;border-radius:50%;overflow:hidden">${bleed(size, 0.7)}</div>`;
const fgOnly = (size: number) => img(svg(512, 512, '0 0 512 512', fit(markElements(WHITE), 0.62)), size);
const splash = (w: number, h: number) => `<div style="width:${w}px;height:${h}px;background:${BLUE};display:grid;place-items:center">${img(svg(512, 512, '0 0 512 512', markElements(WHITE)), Math.round(Math.min(w, h) * 0.3))}</div>`;

const og = page(1200, 630, `
  <div style="display:flex;align-items:center;height:630px;background:#FFFFFF;font-family:PPSans,sans-serif;color:${INK}">
    <div style="width:720px;padding-left:80px">
      <div style="display:flex;align-items:center;gap:20px">${img(svg(512, 512, '0 0 512 512', markElements(BLUE)), 80)}<span style="font-size:54px;font-weight:700;letter-spacing:-2px">PerkPilot</span></div>
      <h1 style="font-size:72px;line-height:1.05;margin:44px 0 20px;font-weight:700;letter-spacing:-2px">Make every<br>swipe count.</h1>
      <p style="font-size:26px;color:#596273;margin:0">Know which card to use. Never waste free money.</p>
    </div>
    <div style="flex:1;height:630px;background:#F1F1EE;display:grid;place-items:center">${img(svg(512, 512, '0 0 512 512', tile(fit(markElements(WHITE), 0.78), 112)), 300)}</div>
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
  writeFileSync(join(root, R, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BLUE}</color>\n</resources>\n`);
  const I = 'ios/App/App/Assets.xcassets/';
  await shoot(page(1024, 1024, bleed(1024, 0.78)), 1024, 1024, `${I}AppIcon.appiconset/AppIcon-512@2x.png`, false);
  for (const n of ['', '-1', '-2']) await shoot(page(2732, 2732, splash(2732, 2732)), 2732, 2732, `${I}Splash.imageset/splash-2732x2732${n}.png`, false);
  // Source art for `npx @capacitor/assets generate` (and for the stores): see docs/NATIVE-APPS.md
  await shoot(page(1024, 1024, bleed(1024, 0.78)), 1024, 1024, 'assets/icon-only.png', false);
  await shoot(page(1024, 1024, fgOnly(1024)), 1024, 1024, 'assets/icon-foreground.png');
  await shoot(page(1024, 1024, `<div style="width:1024px;height:1024px;background:${BLUE}"></div>`), 1024, 1024, 'assets/icon-background.png', false);
  await shoot(page(2732, 2732, splash(2732, 2732)), 2732, 2732, 'assets/splash.png', false);
  await shoot(page(2732, 2732, splash(2732, 2732)), 2732, 2732, 'assets/splash-dark.png', false);
  await b.close();
})();
