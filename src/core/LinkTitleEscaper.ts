/**
 * Escaper of the link title syntax: text written between title delimiters,
 * `"title"`, `'title'` or `(title)`.
 * https://spec.commonmark.org/0.31.2/#link-title
 *
 * The delimiter is picked to need the fewest escapes. Backslash escapes and
 * character references work in a title, so line endings are written as
 * character references: a title spanning lines would end the link at a blank
 * line or at a line that starts a block.
 *
 * cmark-gfm takes the longest match for a title, so in `(a\\))` it reads
 * `\\)` as `\` and an escaped `)`, and the title runs over the `)` that
 * closes the link. A title in parentheses ends with a backslash written as
 * `&#92;` instead.
 */
import {
  blockStartFirstCharacters,
  blockStartPattern,
  neutralizeBlockStart,
} from './constructions/lineStart.ts';
import { backslash, characterReference } from './constructions/inline.ts';
import type { EscapeContext, TextOptions } from './options.ts';

/** A pair of title delimiters, `()` for `(` and `)`. */
export type TitleDelimiter = '"' | '\'' | '()';

/** Suboptions of `linkTitle`, see README. */
export interface LinkTitleSuboptions {
  /** The delimiter to use, or those to pick from, preferred first */
  delimiters?: TitleDelimiter | readonly TitleDelimiter[];
  /** Delimiters escaped also when another one is picked */
  alwaysEscapeDelimiters?: readonly TitleDelimiter[];
}

/**
 * Options as GfmEscape takes them. 0.2 turned the title escapes off with
 * `linkTitle: false`, here every value that is not an object gives the
 * defaults.
 */
export interface LinkTitleOptions extends Pick<TextOptions, 'table'> {
  linkTitle?: boolean | LinkTitleSuboptions;
}

/** A link title is written as `start + content + end`. */
export interface LinkTitle {
  readonly delimiter: TitleDelimiter;
  /** `delimiter`, or `(` for `()` */
  readonly start: string;
  /** `delimiter`, or `)` for `()` */
  readonly end: string;
  readonly content: string;
}

const DEFAULT_DELIMITERS: readonly TitleDelimiter[] = ['"', '\'', '()'];
const QUOTE = 0x22;
const APOSTROPHE = 0x27;
const LEFT_PAREN = 0x28;
const RIGHT_PAREN = 0x29;
const BACKSLASH = 0x5c;

/** How many characters of each delimiter the input has. */
function countDelimiters(input: string): Record<TitleDelimiter, number> {
  const counts = { '"': 0, '\'': 0, '()': 0 };
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    if (c === QUOTE) {
      counts['"']++;
    } else if (c === APOSTROPHE) {
      counts['\'']++;
    } else if (c === LEFT_PAREN || c === RIGHT_PAREN) {
      counts['()']++;
    }
  }
  return counts;
}

/** A line ending as character references, and the block start after it. */
function encodeLineEnding(lineEnding: string, blockStart: string | undefined): string {
  const encoded = lineEnding.replace('\r', '&#13;').replace('\n', '&#10;');
  return blockStart === undefined ? encoded : encoded + neutralizeBlockStart(blockStart);
}

export class LinkTitleEscaper {
  private readonly allowed: readonly [TitleDelimiter, ...TitleDelimiter[]];
  private readonly alwaysEscaped: readonly TitleDelimiter[];
  /** For each delimiter, the delimiter characters escaped when it is picked */
  private readonly escapedChars: Readonly<Record<TitleDelimiter, string>>;
  private readonly table: boolean;
  private readonly firstLine: RegExp;
  private readonly firstLineStarts: Uint8Array;
  private readonly pattern: RegExp;

  constructor(opts: LinkTitleOptions = {}) {
    const { linkTitle } = opts;
    // JavaScript callers may give null, which is an object for typeof
    const sub: LinkTitleSuboptions = linkTitle && typeof linkTitle === 'object' ? linkTitle : {};
    const { delimiters = DEFAULT_DELIMITERS, alwaysEscapeDelimiters = [] } = sub;
    const allowed = typeof delimiters === 'string' ? [delimiters] : delimiters;
    const preferred = allowed[0];
    if (preferred === undefined) {
      throw new TypeError('linkTitle.delimiters must name at least one delimiter.');
    }
    this.allowed = [preferred, ...allowed.slice(1)];
    this.alwaysEscaped = alwaysEscapeDelimiters;
    const charsOf = (picked: TitleDelimiter) => alwaysEscapeDelimiters.concat(picked).join('');
    this.escapedChars = { '"': charsOf('"'), '\'': charsOf('\''), '()': charsOf('()') };
    this.table = !!opts.table;

    // 0.2 escapes block starts in a title too, though the title stays on
    // one line and a block start cannot follow its delimiter.
    const blockStart = blockStartPattern(this.table);
    this.firstLine = new RegExp(blockStart, 'y');
    this.firstLineStarts = blockStartFirstCharacters(this.table);
    const alternatives = [
      `(\\r\\n?|\\n)(${blockStart})?`,
      '[\'"()]',
      backslash.pattern.source,
      characterReference.pattern.source,
    ];
    if (this.table) {
      alternatives.push('\\|');
    }
    this.pattern = new RegExp(alternatives.join('|'), 'g');
  }

  /**
   * The delimiter that adds the fewest escapes, the first allowed one on
   * a tie. A delimiter always escaped adds none, parentheses add one more
   * for a backslash at the end.
   */
  private pick(input: string): TitleDelimiter {
    const { allowed } = this;
    if (allowed.length === 1) {
      return allowed[0];
    }
    const counts = countDelimiters(input);
    const backslashAtEnd = input.charCodeAt(input.length - 1) === BACKSLASH ? 1 : 0;
    let best = allowed[0];
    let bestCost = Infinity;
    for (const d of allowed) {
      let cost = this.alwaysEscaped.indexOf(d) >= 0 ? 0 : counts[d];
      if (d === '()') {
        cost += backslashAtEnd;
      }
      if (cost < bestCost) {
        best = d;
        bestCost = cost;
      }
    }
    return best;
  }

  escape(input: string, context: EscapeContext = {}): LinkTitle {
    const delimiter = this.pick(input);
    const escaped = this.escapedChars[delimiter];
    const pipes = this.table && !!context.inTable;
    let from = 0;
    let marker = '';
    if (context.atLineStart !== false && this.firstLineStarts[input.charCodeAt(0)] === 1) {
      const { firstLine } = this;
      firstLine.lastIndex = 0;
      const m = firstLine.exec(input);
      if (m !== null) {
        marker = neutralizeBlockStart(m[0]);
        from = m[0].length;
      }
    }
    const rest = from > 0 ? input.slice(from) : input;
    const parens = delimiter === '()';
    const last = rest.length - 1;
    const escapeMatch = (m: string, lineEnding?: string, blockStart?: string, at?: number) => {
      if (lineEnding !== undefined) {
        return encodeLineEnding(lineEnding, blockStart);
      }
      switch (m) {
        case '&':
          return '&amp;';
        case '\\':
          return parens && at === last ? '&#92;' : '\\\\';
        case '|':
          return pipes ? '\\|' : m;
        default:
          // a delimiter character
          return escaped.includes(m) ? `\\${m}` : m;
      }
    };
    const content = marker + rest.replace(this.pattern, escapeMatch);
    return {
      delimiter,
      start: parens ? '(' : delimiter,
      end: parens ? ')' : delimiter,
      content,
    };
  }
}
