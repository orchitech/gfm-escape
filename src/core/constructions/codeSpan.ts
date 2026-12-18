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
      if (!token.fixed) {
        // eslint-disable-next-line no-param-reassign
        token.out = (counts.get(token.text.length) ?? 0) > 1 ? escapeEach(token.text) : token.text;
      }
    });
  },
};

/**
 * Write text whose backticks stay as they are, such as a kept autolink.
 * In an isolated input its backtick runs still count, so that a run of the
 * same length elsewhere in the paragraph is escaped: before the text, it would
 * open a code span that ends inside it.
 * @param start position of the text in the input
 */
export function writeKeepingBackticks(run: Run, text: string, start: number): void {
  const runs = /`+/g;
  let written = 0;
  for (let m = runs.exec(text); m !== null; m = runs.exec(text)) {
    if (m.index > written) {
      run.write(text.slice(written, m.index));
    }
    run.addPending(codeSpanPairs, start + m.index, m[0], true);
    written = m.index + m[0].length;
  }
  if (written < text.length) {
    run.write(text.slice(written));
  }
}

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
