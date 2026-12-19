import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/agent/**/*.test.ts'],
    exclude: ['tests/integration/**', 'tests/live/**', 'node_modules/**'],
    clearMocks: true,
    restoreMocks: true,
  },
});
