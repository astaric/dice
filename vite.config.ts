/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { splashScreens } from './splash';

/** Writes dist/sw.js with a list of everything built, under a cache name that changes with the content. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    closeBundle() {
      const files = readdirSync('dist', { recursive: true, encoding: 'utf8' })
        // Not the startup images: iOS fetches the one it needs itself, when the app is added to the Home Screen.
        .filter((file) => file !== 'sw.js' && !file.startsWith('splash') && statSync(join('dist', file)).isFile())
        .sort();
      const source = readFileSync('src/sw.js', 'utf8');
      const hash = createHash('sha256').update(source);
      for (const file of files) hash.update(file).update(readFileSync(join('dist', file)));
      const header = `const CACHE = 'dice-${hash.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(files)};\n`;
      writeFileSync('dist/sw.js', header + source);
    },
  };
}

// `npm run dev:phone` serves HTTPS with a self-signed certificate: phones allow motion and wake lock only on secure pages.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [splashScreens(), serviceWorker(), ...(mode === 'phone' ? [basicSsl()] : [])],
  server: { host: true, port: mode === 'phone' ? 5176 : 5175, strictPort: true },
  // The slow fairness checks are outside `dir`: they run only when asked for, with `--dir fairness`.
  test: { dir: 'src', testTimeout: 60_000 },
  // Three.js and the physics WebAssembly are large by nature.
  build: { chunkSizeWarningLimit: 5000 },
}));
