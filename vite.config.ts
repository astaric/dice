/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true, port: 5175, strictPort: true },
  test: { include: ['src/**/*.test.ts'], testTimeout: 60_000 },
  // Three.js and the physics WebAssembly are large by nature.
  build: { chunkSizeWarningLimit: 5000 },
});
