import { describe, expect, it } from 'vitest';
import type { EscapeMetadata, GfmContext, GfmEscape } from '../../tools/builds.ts';
import { backtranslation, backtranslationFailures } from './backtranslation.ts';

/** A string to escape, or a string with the context to escape it in. */
type Input = string | [string, GfmContext | null];

/** An input, or an input with the output it must escape to. */
type Case = Input | [Input, string];

const hasExpectedOutput = (entry: Case): entry is [Input, string] => Array.isArray(entry) && typeof entry[1] === 'string';

const splitInput = (input: Input): [string, GfmContext] => (typeof input === 'string' ? [input, {}] : [input[0], input[1] ?? {}]);

function itProducesExpectedOutput(escaper: GfmEscape, input: Input, expected: string): void {
  const [inputStr, gfmContext] = splitInput(input);
  it(`produces '${expected}'`, () => {
    expect(escaper.escape(inputStr, gfmContext)).toBe(expected);
  });
}

/** Assert that the string escapes and renders back to itself using cmark-gfm. */
function itBacktranslates(escaper: GfmEscape, input: Input): void {
  const [inputStr, gfmContext] = splitInput(input);
  if (gfmContext.inTable || gfmContext.atLineStart === false) {
    // TODO: provide syntax rendering and backtranslation also for contextual escaping
    return;
  }
  it(`renders '${inputStr}' to matching output`, () => {
    const metadata: EscapeMetadata = {};
    const md = escaper.escape(inputStr, gfmContext, metadata);
    const escaping = { syntaxName: escaper.syntax.name, gfmContext, opts: escaper.opts };
    const result = backtranslation(escaping, inputStr, { md, metadata });
    expect(result ? backtranslationFailures(result) : ['cannot render back']).toEqual([]);
  });
}

/**
 * Test the escaper on each case: the output, if given, and that the output
 * renders back to the input in cmark-gfm.
 */
export function describeEscapeBehavior(
  suite: string,
  escaper: GfmEscape,
  cases: readonly Case[],
): void {
  describe(suite, () => {
    for (const entry of cases) {
      if (hasExpectedOutput(entry)) {
        const [input, expected] = entry;
        itProducesExpectedOutput(escaper, input, expected);
        itBacktranslates(escaper, input);
      } else {
        itBacktranslates(escaper, entry);
      }
    }
  });
}
