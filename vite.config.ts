/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev:phone` serves HTTPS with a self-signed certificate: phones allow motion and wake lock only on secure pages.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'phone' ? [basicSsl()] : [],
  server: { host: true, port: mode === 'phone' ? 5176 : 5175, strictPort: true },
  test: { include: ['src/**/*.test.ts'], testTimeout: 60_000 },
  // Three.js and the physics WebAssembly are large by nature.
  build: { chunkSizeWarningLimit: 5000 },
}));
