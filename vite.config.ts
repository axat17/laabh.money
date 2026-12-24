import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

/** Emits dist/sw.js from src/sw-template.js with a build version + the app-shell file list (production only). */
function serviceWorker(): Plugin {
  return {
    name: 'perkpilot-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.values(bundle).map(f => f.fileName);
      const entry = Object.values(bundle).filter(f => f.type === 'chunk' && f.isEntry).map(f => f.fileName);
      const css = files.filter(f => f.endsWith('.css'));
      const shell = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icons/icon-192.png', ...entry.map(f => './' + f), ...css.map(f => './' + f)];
      const version = createHash('sha256').update(files.sort().join('|')).digest('hex').slice(0, 10);
      const src = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8')
        .replace('__VERSION__', version).replace('__SHELL__', JSON.stringify(shell));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

/** Ionic's packages don't say they are safe to trim, so one button would pull in the whole library. They are: keep only the parts we use. */
const trimIonic: Plugin = {
  name: 'perkpilot-trim-ionic', enforce: 'pre', apply: 'build',
  async resolveId(id, importer, opts) {
    if (!/ionic|stencil/.test(id + (importer ?? '')) || id.endsWith('.css')) return null;
    const r = await this.resolve(id, importer, { ...opts, skipSelf: true });
    return r && /node_modules\/(@ionic|ionicons|@stencil)\//.test(r.id) && !r.id.endsWith('.css') ? { ...r, moduleSideEffects: false } : r;
  },
  // We always use the iPhone look, so the Android look's styles can stay out of the download.
  transform(code, id) {
    if (!/node_modules\/@ionic\/core\/components\//.test(id)) return null;
    return { code: code.replace(/,md:('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\}/g, ',md:""}'), map: null };
  },
};

export default defineConfig({
  base: './', // works on any GitHub Pages repo path
  plugins: [trimIonic, react(), serviceWorker()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' }, // MapLibre's worker (lazy map chunk) is an ES module
  // Ionic's parts draw inside a real browser only, so unit tests get plain HTML stand-ins (the e2e checks use the real ones).
  test: { globals: true, environment: 'jsdom', setupFiles: ['./src/test/setup.ts'], alias: { '@ionic/react': fileURLToPath(new URL('./src/test/ionic.tsx', import.meta.url)) } },
});
