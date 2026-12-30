/**
 * Link brackets. A `[` and a later `]` can make a link or an image:
 * https://spec.commonmark.org/0.31.2/#links
 * https://spec.commonmark.org/0.31.2/#images
 *
 * They need not be followed by a destination. A shortcut reference link or
 * a footnote reference is a link if a definition elsewhere in the document
 * has its label, so any pair counts, and so does a link reference definition
 * or a task list item marker:
 * https://spec.commonmark.org/0.31.2/#link-reference-definitions
 * https://github.github.com/gfm/#footnotes
 * https://github.github.com/gfm/#task-list-items-extension-
 *
 * In a fragment every bracket is escaped, as in 0.2, since a partner may be
 * outside. In link text and image description too, as the brackets around
 * them are partners. In an isolated inline content a bracket waits for the
 * end of the paragraph: a `[` is escaped when a `]` comes later in it, and
 * a `]` when a `[` comes earlier. A bracket left as it is then has no
 * partner in the output.
 */
import type { PairedConstruction, PendingToken, Run } from '../Run.ts';
import { matchedText, type MatchingContext, type Trigger } from '../Trigger.ts';

const OPENER = '[';

/* eslint-disable no-param-reassign -- resolving a token sets its output */
export const bracketPairs: PairedConstruction = {
  resolve(tokens: PendingToken[]): void {
    let firstOpener = tokens.length;
    let lastCloser = -1;
    tokens.forEach(({ text }, i) => {
      if (text !== OPENER) {
        lastCloser = i;
      } else if (firstOpener === tokens.length) {
        firstOpener = i;
      }
    });
    tokens.forEach((token, i) => {
      if (!token.fixed && (token.text === OPENER ? i < lastCloser : i > firstOpener)) {
        token.out = `\\${token.text}`;
      }
    });
  },
};
/* eslint-enable no-param-reassign */

function pairsBrackets(run: Run): boolean {
  return run.isolated && run.context.inLink !== true && run.context.inImage !== true;
}

/**
 * cmark-gfm looks for no extended autolink after an unclosed `[`, so a link
 * that stays an extended autolink counts as a `]`: the `[` before it are
 * escaped.
 * https://github.com/github/cmark-gfm/blob/0.29.0.gfm.14/extensions/autolink.c
 * @param index position of the link in the input
 */
export function closeBracketsBefore(run: Run, index: number): void {
  if (pairsBrackets(run)) {
    run.addPending(bracketPairs, index, '', '');
  }
}

const EXCLAMATION_MARK = 0x21;

/** Whether the input ends with `!`, which makes an image of a link put after it. */
export function endsWithImageMarker(input: string): boolean {
  return input.charCodeAt(input.length - 1) === EXCLAMATION_MARK;
}

/**
 * Output for `!` at the end of a fragment. It stays in the trail of an
 * extended autolink, which would take in the link after it too.
 */
export function imageMarkerAtEnd(run: Run): string {
  const { input } = run;
  return !run.isolated && endsWithImageMarker(input) && run.retract(input.length - 1) ? '\\!' : '';
}

export const linkBracket: Trigger = {
  pattern: /[[\]]/,
  first: '[\\]',
  recognize(this: Run, m: MatchingContext): string {
    const bracket = matchedText(m);
    if (!pairsBrackets(this)) {
      return `\\${bracket}`;
    }
    this.addPending(bracketPairs, m.index, bracket);
    return '';
  },
};
