/**
 * Escaper of the CommonMark autolink syntax: the URL or e-mail address
 * written in `<here>`.
 * https://spec.commonmark.org/0.31.2/#autolinks
 *
 * Backslash escapes do not work in an autolink, character references do.
 * Whitespace, ASCII control characters, `<` and `>`, which would end the
 * autolink, are percent-encoded. `&` of a character reference is written as
 * `&amp;`. Nothing makes the input a URI or an e-mail address:
 * isEncodable() tells whether it is one.
 */
import { characterReference } from './constructions/inline.ts';
import type { EscapeContext } from './options.ts';
import { TestedReplace } from './TestedReplace.ts';

// whitespace, ASCII control characters, `<` and `>`, percent-encoded
const ENCODED = '[\\x00-\\x1f\\x7f<>\\s]';
const AUTOLINK = `${ENCODED}|${characterReference.pattern.source}`;

// schemes 0.2 takes for an autolink, as extended autolinks do
const AUTOLINKED_SCHEME = /^(?:https?|ftp):\/\//i;
// Adapted from the non-normative regex in the HTML5 spec. At the start of
// a line, `<?` and `<!` start an HTML block instead of an autolink:
// https://spec.commonmark.org/0.31.2/#html-blocks
const EMAIL_ADDRESS = /^(?![?!])[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*$/i;

/**
 * `|` is matched in a table only: cmark-gfm splits a table row at unescaped
 * pipes, and drops the backslash of `\|`, before it parses the inlines of
 * the cells.
 */
function escapeMatch(m: string): string {
  switch (m) {
    case '&':
      return '&amp;';
    case '|':
      return '\\|';
    default:
      return encodeURIComponent(m);
  }
}

const PERCENT_ENCODED = new RegExp(ENCODED);
const ESCAPE = new TestedReplace(AUTOLINK, escapeMatch);
const ESCAPE_IN_TABLE = new TestedReplace(`${AUTOLINK}|\\|`, escapeMatch);

export class CmAutolinkEscaper {
  /**
   * Whether the input can be an autolink: a URL with the `http`, `https`
   * or `ftp` scheme, or an e-mail address that does not start with `?`
   * or `!`.
   */
  static isEncodable(input: string): boolean {
    return AUTOLINKED_SCHEME.test(input) || EMAIL_ADDRESS.test(input);
  }

  /** Whether escape() leaves the input as it is, a pipe in a table aside. */
  static wouldBeUnaltered(input: string): boolean {
    return !ESCAPE.matches(input);
  }

  /**
   * Whether the text of the autolink is the input. Percent-encoding shows in
   * the text, `&amp;` and an escaped pipe do not.
   */
  static readsAsInput(input: string): boolean {
    return !PERCENT_ENCODED.test(input);
  }

  escape(input: string, context: EscapeContext = {}): string {
    return (context.inTable ? ESCAPE_IN_TABLE : ESCAPE).replace(input);
  }
}
