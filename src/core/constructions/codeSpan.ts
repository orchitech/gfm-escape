/**
 * Backtick runs, which open and close code spans and backtick code fences.
 * https://spec.commonmark.org/0.31.2/#code-spans
 *
 * In a fragment every backtick is escaped, as in 0.2. In an isolated inline
 * content a run waits for the end of the paragraph: it is escaped whole when
 * another run has the same length, since the two would make a code span.
 * Escaping only some of its backticks would leave a shorter run.
 *
 * Three or more backticks at the start of a line open a code fence, which
 * interrupts the paragraph, unless a backtick follows on the line.
 * https://spec.commonmark.org/0.31.2/#fenced-code-blocks
 */
import { CR, LF, escapeEach } from '../chars.ts';
import type { PairedConstruction, PendingToken, Run } from '../Run.ts';
import { matchedText, type MatchingContext, type Trigger } from '../Trigger.ts';

const BACKTICK = 0x60;

/* eslint-disable no-param-reassign -- resolving a token sets its output */
export const codeSpanPairs: PairedConstruction = {
  resolve(tokens: PendingToken[]): void {
    const counts = new Map<number, number>();
    tokens.forEach(({ text }) => counts.set(text.length, (counts.get(text.length) ?? 0) + 1));
    tokens.forEach((token) => {
      if (!token.fixed && (counts.get(token.text.length) ?? 0) > 1) {
        token.out = escapeEach(token.text);
      }
    });
    // An escaped backtick is a run of one in the output. A code span opened
    // by a single backtick ends there, as backslash escapes do not work in it.
    if (tokens.some((token) => token.out !== token.text)) {
      tokens.forEach((token) => {
        if (!token.fixed && token.text.length === 1) {
          token.out = escapeEach(token.text);
        }
      });
    }
  },
};
/* eslint-enable no-param-reassign */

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
    run.addPending(codeSpanPairs, start + m.index, m[0], m[0]);
    written = m.index + m[0].length;
  }
  if (written < text.length) {
    run.write(text.slice(written));
  }
}

function opensFence(run: Run, start: number, text: string): boolean {
  if (text.length < 3 || !run.isLineStart(start)) {
    return false;
  }
  const { input } = run;
  for (let i = start + text.length; i < input.length; i++) {
    const c = input.charCodeAt(i);
    if (c === LF || c === CR) {
      return true;
    }
    if (c === BACKTICK) {
      return false;
    }
  }
  return true;
}

export const backtickRun: Trigger = {
  pattern: /`+/,
  first: '`',
  recognize(this: Run, m: MatchingContext): string {
    const run = matchedText(m);
    if (!this.isolated) {
      return escapeEach(run);
    }
    const fence = opensFence(this, m.index, run);
    this.addPending(codeSpanPairs, m.index, run, fence ? escapeEach(run) : undefined);
    return '';
  },
};
