/**
 * Escaper of the link destination syntax: the URL written in `[text](here)`.
 * https://spec.commonmark.org/0.31.2/#link-destination
 *
 * The destination is written without `<` and `>` around it, so it may not
 * contain spaces or ASCII control characters, and its parentheses must be
 * balanced. Whitespace and control characters are percent-encoded, which
 * keeps the URL, parentheses, `<` and `>` are escaped with a backslash.
 * Backslash escapes and character references work in a destination, so
 * a backslash that would escape what follows it is escaped, and so is `&`
 * of a character reference. An empty destination is written as `<>`.
 *
 * Not wired into GfmEscape yet.
 */
import { characterReference } from './constructions/inline.ts';
import type { EscapeContext, TextOptions } from './options.ts';

export type LinkDestinationOptions = Pick<TextOptions, 'table'>;

// ASCII control characters and whitespace, percent-encoded
const ENCODED = '[\\x00-\\x1f\\x7f\\s]';
// A backslash before ASCII punctuation, before a character that is
// percent-encoded, or at the end, where the caller writes `)`
const BACKSLASH = `\\\\(?=[!-/:-@[-\`{-~]|${ENCODED}|$)`;

const ALTERNATIVES = ['[()<>]', BACKSLASH, characterReference.pattern.source, ENCODED];
const DESTINATION = new RegExp(ALTERNATIVES.join('|'), 'g');
const DESTINATION_IN_TABLE = new RegExp([...ALTERNATIVES, '\\|'].join('|'), 'g');
// The first characters of all the above: most URLs have none, and a test is
// cheaper than a replace.
// eslint-disable-next-line no-control-regex
const PRETEST = /[()<>\\&|\x00-\x1f\x7f\s]/;

/**
 * `|` is matched in a table only: cmark-gfm splits a table row at unescaped
 * pipes before it parses the inlines of the cells.
 */
function escapeMatch(m: string): string {
  switch (m) {
    case '(':
    case ')':
    case '<':
    case '>':
    case '\\':
    case '|':
      return `\\${m}`;
    case '&':
      return '&amp;';
    default:
      return encodeURIComponent(m);
  }
}

export class LinkDestinationEscaper {
  private readonly table: boolean;

  constructor(opts: LinkDestinationOptions = {}) {
    this.table = !!opts.table;
  }

  escape(input: string, context: EscapeContext = {}): string {
    if (input.length === 0) {
      return '<>';
    }
    if (!PRETEST.test(input)) {
      return input;
    }
    const pattern = this.table && context.inTable ? DESTINATION_IN_TABLE : DESTINATION;
    return input.replace(pattern, escapeMatch);
  }
}
