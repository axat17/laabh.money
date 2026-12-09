import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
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

export default defineConfig({
  base: './', // works on any GitHub Pages repo path
  plugins: [react(), tailwindcss(), serviceWorker()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' }, // MapLibre's worker (lazy map chunk) is an ES module
  test: { globals: true, environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] },
});
