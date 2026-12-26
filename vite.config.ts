import { defineConfig } from 'vitest/config';

// Relative base so the static build runs from any folder on any simple web host.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
