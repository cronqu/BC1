import { defineConfig } from 'vitest/config';

// Relative base so the static build runs from any folder on any simple web host.
export default defineConfig({
  base: './',
  // A single-bundle game by design (Phaser and every level load at once), so the size warning starts higher.
  build: { target: 'es2022', chunkSizeWarningLimit: 2500 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
