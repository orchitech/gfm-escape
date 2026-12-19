/**
 * Escaper of the code span syntax: text written between backtick strings.
 * https://spec.commonmark.org/0.31.2/#code-spans
 *
 * Backslash escapes do not work in a code span, so the content stays as it
 * is. What keeps it one code span are its delimiters: a backtick string
 * longer than any backtick run in the content, and a space inside them where
 * the content would join them or lose a space at its ends.
 *
 * Not wired into GfmEscape yet.
 */
import type { EscapeContext, TextOptions } from './options.ts';

export type CodeSpanOptions = Pick<TextOptions, 'table'>;

/** A code span is written as `fence + padding + content + padding + fence`. */
export interface CodeSpan {
  /** Backticks around the content: one more than its longest backtick run */
  readonly fence: string;
  /** A space inside the fences, or '' when none is needed */
  readonly padding: string;
  readonly content: string;
}

const BACKTICK = 0x60;
const SPACE = 0x20;
const LINE_ENDINGS = /\r\n?|\n/g;
const NOT_SPACE = /[^ ]/;
const PIPES = /\|/g;

/**
 * A renderer turns each line ending in a code span into a space. Spaces
 * render the same and keep the next line from starting a block that ends
 * the code span, such as a list item, a block quote or a blank line.
 */
function replaceLineEndings(input: string): string {
  return input.includes('\n') || input.includes('\r') ? input.replace(LINE_ENDINGS, ' ') : input;
}

function longestBacktickRun(s: string): number {
  let longest = 0;
  let start = s.indexOf('`');
  while (start >= 0) {
    let end = start + 1;
    while (s.charCodeAt(end) === BACKTICK) {
      end++;
    }
    longest = Math.max(longest, end - start);
    start = s.indexOf('`', end);
  }
  return longest;
}

/**
 * A backtick at either end would join the fence. Content that starts and
 * ends with a space and is not all spaces loses one space at each end.
 */
function needsPadding(s: string): boolean {
  const first = s.charCodeAt(0);
  const last = s.charCodeAt(s.length - 1);
  return first === BACKTICK
    || last === BACKTICK
    || (first === SPACE && last === SPACE && NOT_SPACE.test(s));
}

export class CodeSpanEscaper {
  private readonly table: boolean;

  constructor(opts: CodeSpanOptions = {}) {
    this.table = !!opts.table;
  }

  /**
   * An empty input gives an empty content, which no code span can have:
   * a fence alone is literal text.
   */
  escape(input: string, context: EscapeContext = {}): CodeSpan {
    let content = replaceLineEndings(input);
    const fence = '`'.repeat(longestBacktickRun(content) + 1);
    const padding = needsPadding(content) ? ' ' : '';
    // cmark-gfm splits a table row at unescaped pipes before it parses the
    // inlines of the cells, and drops the backslash of `\|` in a code span too.
    // https://github.github.com/gfm/#example-200
    if (this.table && context.inTable && content.includes('|')) {
      content = content.replace(PIPES, '\\|');
    }
    return { fence, padding, content };
  }
}
