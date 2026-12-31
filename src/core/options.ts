/** How an autolink is written when its text cannot stay as it is (README). */
export type AutolinkTransformation = 'keep' | 'entities' | 'commonmark' | 'breakup' | 'breakafter';

/** Suboptions of `extAutolink`, see README. */
export interface ExtAutolinkOptions {
  breakUrl?: boolean;
  breakWww?: boolean;
  breaker?: string;
  allowedTransformations?: readonly AutolinkTransformation[];
  allowAddHttpScheme?: boolean;
  inImage?: boolean;
}

/**
 * Options of the text syntax, as GfmEscape takes them.
 */
export interface TextOptions {
  strikethrough?: boolean | { optimizeForDoubleTilde?: boolean };
  table?: boolean | object;
  extAutolink?: boolean | ExtAutolinkOptions;
  emphasisNonDelimiters?: boolean | { maxIntrawordUnderscoreRun?: number | boolean };
}

export interface ResolvedOptions {
  /** `null` when strikethrough is off and `~` needs no escape */
  readonly strikethrough: { readonly optimizeForDoubleTilde: boolean } | null;
  readonly table: boolean;
  /** `null` when extended autolinks are off and need no care */
  readonly extAutolink: Readonly<Required<ExtAutolinkOptions>> | null;
  /** `null` when every `*` and `_` is escaped */
  readonly emphasisNonDelimiters: { readonly maxIntrawordUnderscoreRun: number | false } | null;
}

/**
 * Where the escaped text goes, given with each call.
 */
export interface EscapeContext {
  /** In a table cell, where `|` ends the cell */
  inTable?: boolean;
  /** In the text of a link, which can have no link inside */
  inLink?: boolean;
  /** In the description of an image */
  inImage?: boolean;
  /**
   * The text starts a line, so a block marker at its start is escaped.
   * Defaults to `true`.
   */
  atLineStart?: boolean;
  /**
   * The text is a whole inline content, such as a paragraph or a table cell.
   * Delimiters that cannot pair within it are left unescaped. Defaults to
   * `false`: the text may be a part of an inline content, so every delimiter
   * that could pair with something outside is escaped.
   */
  isolated?: boolean;
}

/** `maxIntrawordUnderscoreRun` as 0.2 reads it: `true` means 1. */
function resolveUnderscoreRun(max: number | boolean | undefined): number | false {
  if (typeof max === 'number') {
    return max;
  }
  return max ? 1 : false;
}

const TRANSFORMATIONS: readonly AutolinkTransformation[] = ['keep', 'entities', 'commonmark', 'breakup', 'breakafter'];

function resolveExtAutolink(opts: TextOptions['extAutolink']): ResolvedOptions['extAutolink'] {
  if (!opts) {
    return null;
  }
  const o: ExtAutolinkOptions = typeof opts === 'object' ? opts : {};
  return {
    breakUrl: o.breakUrl ?? false,
    breakWww: o.breakWww ?? false,
    breaker: o.breaker ?? '<!-- -->',
    // 0.2 skips names it does not know
    allowedTransformations: (o.allowedTransformations ?? ['entities', 'commonmark'])
      .filter((t) => TRANSFORMATIONS.indexOf(t) >= 0),
    allowAddHttpScheme: o.allowAddHttpScheme ?? false,
    inImage: o.inImage ?? false,
  };
}

/**
 * Resolve the options the way 0.2 does: a feature given as `true` or an object
 * is on, `emphasisNonDelimiters` is on unless turned off.
 */
export function resolveOptions(opts: TextOptions = {}): ResolvedOptions {
  const { strikethrough, emphasisNonDelimiters: end } = opts;
  let emphasisNonDelimiters: ResolvedOptions['emphasisNonDelimiters'] = null;
  if (end === undefined || end) {
    const max = typeof end === 'object' ? end.maxIntrawordUnderscoreRun : undefined;
    emphasisNonDelimiters = { maxIntrawordUnderscoreRun: resolveUnderscoreRun(max) };
  }
  return {
    strikethrough: strikethrough
      ? { optimizeForDoubleTilde: typeof strikethrough === 'object' && !!strikethrough.optimizeForDoubleTilde }
      : null,
    table: !!opts.table,
    extAutolink: resolveExtAutolink(opts.extAutolink),
    emphasisNonDelimiters,
  };
}
