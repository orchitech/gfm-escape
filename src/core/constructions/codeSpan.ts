/**
 * Backtick runs, which open and close code spans and backtick code fences.
 * https://spec.commonmark.org/0.31.2/#code-spans
 *
 * In a fragment every backtick is escaped, as in 0.2. In an isolated inline
 * content a run waits for the end of the paragraph: it is escaped whole when
 * another run has the same length, since the two would make a code span.
 * Escaping only some of its backticks would leave a shorter run.
 */
import { escapeEach } from '../chars.ts';
import type { PairedConstruction, PendingToken, Run } from '../Run.ts';
import { matchedText, type MatchingContext, type Trigger } from '../Trigger.ts';

export const codeSpanPairs: PairedConstruction = {
  resolve(tokens: PendingToken[]): void {
    const counts = new Map<number, number>();
    tokens.forEach(({ text }) => counts.set(text.length, (counts.get(text.length) ?? 0) + 1));
    tokens.forEach((token) => {
      // eslint-disable-next-line no-param-reassign
      token.out = (counts.get(token.text.length) ?? 0) > 1 ? escapeEach(token.text) : token.text;
    });
  },
};

export const backtickRun: Trigger = {
  pattern: /`+/,
  first: '`',
  recognize(this: Run, m: MatchingContext): string {
    const run = matchedText(m);
    if (!this.isolated) {
      return escapeEach(run);
    }
    this.addPending(codeSpanPairs, m.index, run);
    return '';
  },
};
