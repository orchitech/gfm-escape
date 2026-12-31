/**
 * `GfmEscape` escapes plain text for CommonMark and GitHub Flavored Markdown,
 * so that it renders back as the same text.
 * @author Martin Cizek, Orchitech Solutions
 * @see https://github.com/orchitech/gfm-escape#readme
 * @license MIT
 */
import {
  CmAutolinkEscaper,
  CodeSpanEscaper,
  LinkDestinationEscaper,
  LinkTitleEscaper,
  TextEscaper,
  type EscapeContext,
  type LinkTitleOptions,
  type TextOptions,
  type TitleDelimiter,
} from './core/index.ts';
import { resolveSyntax, Syntax, type SyntaxName } from './Syntax.ts';

/** Escaping options, see README. One object can serve escapers of all syntaxes. */
type GfmEscapeOptions = TextOptions & LinkTitleOptions;

/** Where the escaped text goes, see README. */
type GfmContext = Pick<EscapeContext, 'inLink' | 'inImage' | 'inTable' | 'atLineStart'>;

/** What escape() tells about its output, filled in by the codeSpan and linkTitle syntaxes. */
interface EscapeMetadata {
  /** codeSpan: backticks the output adds to the one backtick on each side */
  extraBacktickString?: string;
  /** codeSpan: a space the output has inside the backticks on each side, or '' */
  extraSpace?: string;
  /** linkTitle: the delimiter picked */
  delimiter?: TitleDelimiter;
  /** linkTitle: what to write before the output */
  startDelimiter?: string;
  /** linkTitle: what to write after the output */
  endDelimiter?: string;
}

type Escape = (input: string, context: GfmContext, metadata: EscapeMetadata) => string;

/** The code span as 0.2 writes it: without the one backtick the caller adds. */
function codeSpanEscape(opts: GfmEscapeOptions): Escape {
  const escaper = new CodeSpanEscaper(opts);
  return (input, context, metadata) => {
    const { fence, padding, content } = escaper.escape(input, context);
    const extraBacktickString = fence.slice(1);
    Object.assign(metadata, { extraBacktickString, extraSpace: padding });
    return `${extraBacktickString}${padding}${content}${padding}${extraBacktickString}`;
  };
}

/** The link title without its delimiters, which go to the metadata. */
function linkTitleEscape(opts: GfmEscapeOptions): Escape {
  const escaper = new LinkTitleEscaper(opts);
  return (input, context, metadata) => {
    const { delimiter, start, end, content } = escaper.escape(input, context);
    Object.assign(metadata, { delimiter, startDelimiter: start, endDelimiter: end });
    return content;
  };
}

function createEscape(syntax: Syntax, opts: GfmEscapeOptions): Escape {
  switch (syntax.name) {
    case 'text': {
      const escaper = new TextEscaper(opts);
      return (input, context) => escaper.escape(input, context);
    }
    case 'linkDestination': {
      const escaper = new LinkDestinationEscaper(opts);
      return (input, context) => escaper.escape(input, context);
    }
    case 'cmAutolink': {
      const escaper = new CmAutolinkEscaper(opts);
      return (input, context) => escaper.escape(input, context);
    }
    case 'codeSpan':
      return codeSpanEscape(opts);
    case 'linkTitle':
      return linkTitleEscape(opts);
  }
}

class GfmEscape {
  /** The predefined syntaxes, see README */
  static readonly Syntax: typeof Syntax = Syntax;

  readonly syntax: Syntax;
  /** A copy of the options given */
  readonly opts: GfmEscapeOptions;
  private readonly escapeSyntax: Escape;

  /**
   * An escaper is meant to be created once and reused.
   * @param opts escaping options, see README
   * @param syntax the syntax to escape for, or its name
   */
  constructor(opts?: GfmEscapeOptions | null, syntax: Syntax | SyntaxName = Syntax.text) {
    this.syntax = resolveSyntax(syntax);
    this.opts = Object.assign({}, opts);
    this.escapeSyntax = createEscape(this.syntax, this.opts);
  }

  /**
   * @param input the plain text to escape
   * @param gfmContext where the output goes
   * @param metadata filled in with what the output needs around it
   */
  escape(input: string, gfmContext?: GfmContext, metadata: EscapeMetadata = {}): string {
    // JavaScript callers may give null, which a default value does not replace
    return this.escapeSyntax(input, gfmContext ?? {}, metadata);
  }
}

// The CJS build exports the class itself (`module.exports = GfmEscape`), so
// the declarations say `export = GfmEscape` and the types go to a namespace.
// eslint-disable-next-line @typescript-eslint/no-namespace -- types of `export =`
declare namespace GfmEscape {
  export type Options = GfmEscapeOptions;
  export type Context = GfmContext;
  export type Metadata = EscapeMetadata;
  // `Syntax` inside the namespace is this alias, hence the indirection
  export type Syntax = GfmEscape['syntax'];
  export type SyntaxName = GfmEscape['syntax']['name'];
}

export default GfmEscape;
