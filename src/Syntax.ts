/**
 * The syntaxes GfmEscape escapes for, given as `GfmEscape.Syntax.<name>`
 * or by name.
 */
import { CmAutolinkEscaper } from './core/index.ts';

export type SyntaxName = 'text' | 'linkDestination' | 'linkTitle' | 'cmAutolink' | 'codeSpan';

export class Syntax {
  /** Text in a paragraph, a heading or a table cell, the default */
  static readonly text: Syntax = new Syntax('text');
  /** `[text](here)` */
  static readonly linkDestination: Syntax = new Syntax('linkDestination');
  /** `[text](destination "here")`, with the delimiters in the metadata */
  static readonly linkTitle: Syntax = new Syntax('linkTitle');
  /** `<here>`, see isEncodable() */
  static readonly cmAutolink: Syntax = new Syntax('cmAutolink');
  /** `` `here` ``, with the backticks to add in the metadata */
  static readonly codeSpan: Syntax = new Syntax('codeSpan');

  readonly name: SyntaxName;

  private constructor(name: SyntaxName) {
    this.name = name;
  }

  /**
   * Whether the input can be written in the syntax at all: a CommonMark
   * autolink needs a URL or an e-mail address, a code span some content.
   */
  isEncodable(input: string): boolean {
    if (this.name === 'cmAutolink') {
      return CmAutolinkEscaper.isEncodable(input);
    }
    return this.name !== 'codeSpan' || input.length > 0;
  }

  /**
   * Whether the escaped input still reads as the input. Only a CommonMark
   * autolink tells: its link text is the escaped input.
   */
  wouldBeUnaltered(input: string): boolean {
    return this.name !== 'cmAutolink' || CmAutolinkEscaper.wouldBeUnaltered(input);
  }
}

const SYNTAXES: Readonly<Record<SyntaxName, Syntax>> = {
  text: Syntax.text,
  linkDestination: Syntax.linkDestination,
  linkTitle: Syntax.linkTitle,
  cmAutolink: Syntax.cmAutolink,
  codeSpan: Syntax.codeSpan,
};

function isSyntaxName(name: unknown): name is SyntaxName {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(SYNTAXES, name);
}

/** A predefined syntax, also given by its name. */
export function resolveSyntax(syntax: Syntax | SyntaxName): Syntax {
  if (syntax instanceof Syntax) {
    return syntax;
  }
  // JavaScript callers may pass anything
  const name: unknown = syntax;
  if (isSyntaxName(name)) {
    return SYNTAXES[name];
  }
  const names = Object.keys(SYNTAXES).join(', ');
  throw new TypeError(`Unknown syntax '${String(name)}', expected one of: ${names}.`);
}
