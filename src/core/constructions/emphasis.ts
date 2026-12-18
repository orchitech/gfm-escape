/**
 * Runs of `*` and `_`, which can be emphasis delimiters.
 * https://spec.commonmark.org/0.31.2/#emphasis-and-strong-emphasis
 *
 * As in 0.2, a run is escaped unless it cannot be a delimiter run at all
 * (`emphasisNonDelimiters`): `_` inside a word, or a run between spaces.
 * Whether a run pairs is not looked at yet.
 */
import {
  CR,
  FF,
  LF,
  SPACE,
  TAB,
  UNDERSCORE,
  escapeEach,
  isAsciiAlphanumeric,
  isInlineSpace,
} from '../chars.ts';
import type { Run } from '../Run.ts';
import { matchedText, type MatchingContext, type Trigger } from '../Trigger.ts';

// An extended autolink after `_` is a word of its own, so the `_` before it
// can be a delimiter.
const AUTOLINK_START = /(?:[hH][tT][tT][pP][sS]?:\/\/|[fF][tT][pP]:\/\/)[^\s\x21-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]|www\./y;

function autolinkStartsAt(input: string, index: number): boolean {
  AUTOLINK_START.lastIndex = index;
  return AUTOLINK_START.test(input);
}

const isSpaceAfter = (c: number) => c === SPACE || c === TAB || c === LF || c === CR || c === FF;

export const emphasisRun: Trigger = {
  pattern: /\*+|_+/,
  first: '*_',
  recognize(this: Run, m: MatchingContext): string {
    const run = matchedText(m);
    const options = this.options.emphasisNonDelimiters;
    if (options === null) {
      return escapeEach(run);
    }
    const { input } = this;
    const start = m.index;
    const end = start + run.length;
    const before = start > 0 ? input.charCodeAt(start - 1) : -1;
    const after = end < input.length ? input.charCodeAt(end) : -1;
    if (run.charCodeAt(0) === UNDERSCORE
      && isAsciiAlphanumeric(before)
      && isAsciiAlphanumeric(after)
      && !autolinkStartsAt(input, end)) {
      const max = options.maxIntrawordUnderscoreRun;
      return max !== false && run.length > max ? escapeEach(run) : run;
    }
    if ((isInlineSpace(before) || this.isLineStart(start)) && isSpaceAfter(after)) {
      return run;
    }
    return escapeEach(run);
  },
};
