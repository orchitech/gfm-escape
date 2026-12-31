import { describe, expect, it } from 'vitest';
import type { GfmContext, SyntaxName } from '../tools/builds.ts';
import GfmEscape from './gfmEscape.ts';

// What JavaScript callers may pass, though the types refuse it
const NO_CONTEXT = null as unknown as GfmContext;
const INPUT = 'https://orchi.tech/a|"b"';

describe('null as gfmContext (B26)', () => {
  const names: SyntaxName[] = ['text', 'linkDestination', 'linkTitle', 'cmAutolink', 'codeSpan'];
  for (const name of names) {
    for (const table of [false, true]) {
      it(`escapes ${name} as without a context, table: ${table}`, () => {
        const escaper = new GfmEscape({ table }, name);
        expect(escaper.escape(INPUT, NO_CONTEXT)).toBe(escaper.escape(INPUT));
      });
    }
  }
});
