/**
 * Options of the text syntax, as GfmEscape takes them.
 */
export interface TextOptions {
  strikethrough?: boolean | { optimizeForDoubleTilde?: boolean };
  table?: boolean | object;
  extAutolink?: boolean | object;
  emphasisNonDelimiters?: boolean | { maxIntrawordUnderscoreRun?: number | boolean };
}

export interface ResolvedOptions {
  /** `null` when strikethrough is off and `~` needs no escape */
  readonly strikethrough: { readonly optimizeForDoubleTilde: boolean } | null;
  readonly table: boolean;
  readonly extAutolink: boolean;
  /** `null` when every `*` and `_` is escaped */
  readonly emphasisNonDelimiters: { readonly maxIntrawordUnderscoreRun: number | false } | null;
}

/**
 * Where the escaped text goes, given with each call.
 */
export interface EscapeContext {
  inTable?: boolean;
  inLink?: boolean;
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
    extAutolink: !!opts.extAutolink,
    emphasisNonDelimiters,
  };
}
