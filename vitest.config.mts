import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The specs in test/*.spec.js still run in Jasmine against the old engine.
    include: ['test/core/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts'],
    },
  },
});
