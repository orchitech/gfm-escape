import path from 'node:path';
import { createVitest } from 'vitest/node';
import type { EscapeCall } from './inputs.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');

/**
 * Distinct escape() calls the specs make with a predefined syntax. The specs
 * run in Vitest with the local build replaced by a subclass that records each
 * call (see recordEscapeCalls.ts).
 */
export async function specInputs(): Promise<EscapeCall[]> {
  const calls = new Map<string, EscapeCall>();
  const vitest = await createVitest({
    root: ROOT,
    // The specs of the old engine, not the core tests
    include: ['test/*.test.ts'],
    setupFiles: [path.join(import.meta.dirname, 'recordEscapeCalls.ts')],
    watch: false,
    reporters: [{
      onTestCaseResult(testCase) {
        for (const call of testCase.meta().escapeCalls ?? []) {
          calls.set(JSON.stringify(call), call);
        }
      },
    }],
  });
  try {
    const { testModules, unhandledErrors } = await vitest.start();
    if (unhandledErrors.length || !testModules.every((m) => m.ok())) {
      throw new Error('The specs did not pass, run npm test');
    }
  } finally {
    await vitest.close();
  }
  // Test files run in parallel: sort for the same order in every run.
  return [...calls].sort(([a], [b]) => (a < b ? -1 : Number(a > b))).map(([, call]) => call);
}
