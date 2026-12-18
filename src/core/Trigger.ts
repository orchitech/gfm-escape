import type UnionReplacer from 'union-replacer';
import type { Run } from './Run.ts';

export type MatchingContext = UnionReplacer.MatchingContext;

/**
 * The whole match. `capture(0)` is `undefined` only outside a match, and
 * a trigger runs only on one.
 */
export function matchedText(m: MatchingContext): string {
  return m.capture(0) ?? '';
}

/**
 * A pattern for the scanner and the code that decides the output for its
 * match. The code sees the whole input through the run, so the pattern only
 * has to find the place: left context is checked in the code, not with
 * a lookbehind.
 *
 * V8 skips text fast only while the patterns of the scanner together start
 * with at most 16 different characters, so a pattern starts with few and
 * rare characters. `first` lists them as the body of a character class.
 */
export interface Trigger {
  readonly pattern: RegExp;
  readonly first: string;
  readonly recognize: (this: Run, m: MatchingContext) => string;
}
