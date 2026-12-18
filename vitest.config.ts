import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // test/*.test.ts: the specs, run against the old engine's build (dist/).
    // test/core: the new core, run from its sources.
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts'],
    },
  },
});
