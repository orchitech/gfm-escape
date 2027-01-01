/**
 * Line endings and what can follow them at the start of a line.
 *
 * A block start is escaped at the start of a line, where it would interrupt
 * the paragraph or turn it into another block:
 * - thematic break: https://spec.commonmark.org/0.31.2/#thematic-breaks
 * - setext underline: https://spec.commonmark.org/0.31.2/#setext-headings
 * - bullet and ordered list item: https://spec.commonmark.org/0.31.2/#list-items
 * - ATX heading: https://spec.commonmark.org/0.31.2/#atx-headings
 * - tilde code fence: https://spec.commonmark.org/0.31.2/#fenced-code-blocks
 *   (a backtick fence is escaped by the code span trigger),
 * - table delimiter row, with tables: https://github.github.com/gfm/#tables-extension-
 *
 * As in 0.2, a block start is not looked for after indentation (the README
 * input contract), and `>` of a block quote is escaped anywhere.
 *
 * Line endings are `\n`, `\r\n` and `\r`, as in CommonMark. 0.2 also took
 * U+2028 and U+2029 for line endings, which only escaped more.
 */
import { CR, LF, SPACE, TAB } from '../chars.ts';
import type { Run } from '../Run.ts';
import { matchedText, type MatchingContext, type Trigger } from '../Trigger.ts';

const SP = '[ \\t]*';
// Before the end of the line. The spaces there are left out of the match, as
// two of them make a hard line break.
const LINE_END_AHEAD = `(?=${SP}(?![^\\r\\n]))`;
const SPACE_AHEAD = '(?=\\s|$)';

const THEMATIC_BREAK = ['-', '\\*', '_']
  .map((c) => `${c}(?:${SP}${c}){2,}${LINE_END_AHEAD}`)
  .join('|');
// A setext underline of a single `-` is matched as a bullet, one of three or
// more as a thematic break.
const SETEXT_UNDERLINE = `(?:=+|--)${LINE_END_AHEAD}`;
const BULLET_OR_ATX = `(?:[-+*]|#{1,6})${SPACE_AHEAD}`;
const TILDE_FENCE = '~(?=~~)';
const ORDERED_ITEM = `\\d+[.)]${SPACE_AHEAD}`;

// No two SP may meet: a failing match would try to split a long run of
// spaces between them in every possible way, which takes quadratic time.
const TABLE_DELIMITER_ROW = (() => {
  const CELL = ':?-+:?';
  const P = '[|]';
  // a delimiter row has a pipe, either leading or after the first cell
  const HAS_PIPE = `(?=[ \\t:-]*${P})`;
  return `${HAS_PIPE}${SP}(?:${P}${SP})?${CELL}(?:${SP}${P}${SP}${CELL})*(?:${SP}${P})?${LINE_END_AHEAD}`;
})();

/**
 * Pattern of a block start at the start of a line. The alternatives are in
 * the order of 0.2: the first that matches wins.
 */
export function blockStartPattern(table: boolean): string {
  const alternatives = [THEMATIC_BREAK, SETEXT_UNDERLINE, BULLET_OR_ATX, TILDE_FENCE, ORDERED_ITEM];
  if (table) {
    alternatives.unshift(TABLE_DELIMITER_ROW);
  }
  return alternatives.join('|');
}

/**
 * The characters a block start can begin with, as a table of ASCII codes:
 * checking the first character is much cheaper than running the pattern.
 */
export function blockStartFirstCharacters(table: boolean): Uint8Array {
  const chars = new Uint8Array(128);
  `-*_=+#~0123456789${table ? '|: \t' : ''}`.split('').forEach((c) => {
    chars[c.charCodeAt(0)] = 1;
  });
  return chars;
}

const isDigit = (c: number) => c >= 0x30 && c <= 0x39;

/** The escaped form of a block start matched by `blockStartPattern`. */
export function neutralizeBlockStart(marker: string): string {
  if (marker.includes('|')) {
    // a delimiter row, which can also be a bullet list item: `- | -`
    return marker.replace(/\|/g, '\\|').replace(/^([ \t]*)-(?=[ \t])/, '$1\\-');
  }
  if (isDigit(marker.charCodeAt(0))) {
    return `${marker.slice(0, -1)}\\${marker.slice(-1)}`;
  }
  return `\\${marker}`;
}

/**
 * Two spaces before a line ending make a hard line break. An HTML comment
 * after them keeps the spaces as they are.
 * https://spec.commonmark.org/0.31.2/#hard-line-breaks
 */
export function hardLineBreakBefore(run: Run, lineEnd: number): string {
  const { input } = run;
  return lineEnd - 2 >= run.unmatchedStart
    && input.charCodeAt(lineEnd - 1) === SPACE
    && input.charCodeAt(lineEnd - 2) === SPACE
    ? '<!-- spaces -->'
    : '';
}

function isBlankLine(input: string, start: number): boolean {
  let i = start;
  while (i < input.length) {
    const c = input.charCodeAt(i);
    if (c === LF || c === CR) {
      return true;
    }
    if (c !== SPACE && c !== TAB) {
      return false;
    }
    i++;
  }
  return true;
}

/** The trigger for a line ending, with the block start after it. */
export function lineEnding(blockStart: string): Trigger {
  return {
    pattern: new RegExp(`(?:\\r\\n?|\\n)(?:${blockStart})?`),
    first: '\\r\\n',
    recognize(this: Run, m: MatchingContext): string {
      const text = matchedText(m);
      const nl = text.charCodeAt(0) === CR && text.charCodeAt(1) === LF ? 2 : 1;
      const lineEnd = m.index;
      const out = hardLineBreakBefore(this, lineEnd) + text.slice(0, nl);
      if (text.length > nl) {
        return out + neutralizeBlockStart(text.slice(nl));
      }
      if (this.isolated && isBlankLine(this.input, lineEnd + nl)) {
        // pairs do not cross a blank line
        this.endParagraph();
      }
      return out;
    },
  };
}
