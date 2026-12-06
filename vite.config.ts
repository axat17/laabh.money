import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: './', // works on any GitHub Pages repo path
  plugins: [react()],
  test: { globals: true, environment: 'jsdom' },
});
