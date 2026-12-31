// Vitest setup file of specInputs.ts: replaces the local build with
// a subclass that records the escape() calls, and passes each test's calls
// to the reporter in the test's meta.

import { afterEach, vi } from 'vitest';
import type { EscapeMetadata, EscapeOptions, GfmContext } from '../../tools/builds.ts';
import type { EscapeCall } from './inputs.ts';

declare module 'vitest' {
  interface TaskMeta {
    escapeCalls?: EscapeCall[];
  }
}

const recorded = vi.hoisted(() => ({
  calls: [] as EscapeCall[],
  // Longer inputs come from the linear-time specs, they only take time here
  maxLength: 1000,
}));

vi.mock(import('../gfmEscape.ts'), async (importOriginal) => {
  const { default: GfmEscape, createEscaper } = await importOriginal();

  class RecordingGfmEscape extends GfmEscape {
    private readonly recordedOpts: EscapeOptions;

    constructor(...args: ConstructorParameters<typeof GfmEscape>) {
      super(...args);
      this.recordedOpts = JSON.parse(JSON.stringify(args[0] ?? {})) as EscapeOptions;
    }

    override escape(input: string, gfmContext: GfmContext = {}, metadata?: EscapeMetadata): string {
      const syntax = this.syntax.name;
      if (GfmEscape.Syntax[syntax] === this.syntax && input.length <= recorded.maxLength) {
        recorded.calls.push({ syntax, opts: this.recordedOpts, context: { ...gfmContext }, input });
      }
      return super.escape(input, gfmContext, metadata);
    }
  }

  // its calls are not recorded, as releases before 0.3 have nothing to compare
  return { default: RecordingGfmEscape, createEscaper };
});

afterEach(({ task }) => {
  // Vitest passes data to reporters in task.meta.
  // eslint-disable-next-line no-param-reassign
  task.meta.escapeCalls = recorded.calls;
  recorded.calls = [];
});
