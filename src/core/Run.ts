import type { EscapeContext, ResolvedOptions } from './options.ts';

/**
 * A construction whose output depends on what else is in the inline content,
 * such as a code span that needs a closing backtick run. Its triggers add
 * pending tokens, which it decides once the paragraph is complete.
 */
export interface PairedConstruction {
  /** Set `out` of the tokens of this construction in one paragraph. */
  resolve(tokens: PendingToken[], run: Run): void;
}

export interface PendingToken {
  readonly construction: PairedConstruction;
  /** Position of the token in the input */
  readonly start: number;
  /** Text of the token in the input */
  readonly text: string;
  /** The token counts for its construction, but its output is given */
  readonly fixed: boolean;
  /** Output, set when the paragraph is resolved */
  out: string;
}

type Part = string | PendingToken;

/** What a run takes from its syntax besides the triggers. */
export interface RunSyntax {
  /** Constructions whose pending tokens are resolved at the end of a paragraph */
  readonly paired: readonly PairedConstruction[];
  /** Output at the end of the input, decided before the last unmatched slice is written */
  readonly atEnd: (run: Run) => string;
}

/** The paragraph waiting for its pending tokens to be resolved. */
interface PendingParagraph {
  readonly parts: Part[];
  readonly tokens: PendingToken[];
}

/**
 * State of one `escape()` call. It is the UnionReplacer builder and the `this`
 * of the triggers: the scanner hands it the unmatched slices of the input and
 * the triggers' output.
 *
 * Output goes straight to a string. Only once a trigger adds a pending token
 * does the rest of the paragraph wait in `pending`, until a blank line or the
 * end of the input resolves the tokens.
 */
export class Run {
  readonly input: string;
  readonly options: ResolvedOptions;
  readonly context: EscapeContext;
  readonly atLineStart: boolean;
  readonly isolated: boolean;
  private out = '';
  // The unmatched slice before the current match, not written yet, so that
  // a trigger can still take back its end.
  private tailStart = 0;
  private tailEnd = 0;
  // The input up to here is covered by output of a trigger already.
  private consumedEnd = 0;
  private pending: PendingParagraph | null = null;
  private readonly syntax: RunSyntax;

  constructor(input: string, options: ResolvedOptions, context: EscapeContext, syntax: RunSyntax) {
    this.input = input;
    this.options = options;
    this.context = context;
    this.atLineStart = context.atLineStart !== false;
    this.isolated = context.isolated === true;
    this.syntax = syntax;
  }

  /** Start of the unmatched slice that ends at the current match. */
  get unmatchedStart(): number {
    return this.tailStart;
  }

  /** Whether `index` starts a line of the output. */
  isLineStart(index: number): boolean {
    if (index === 0) {
      return this.atLineStart;
    }
    const c = this.input.charCodeAt(index - 1);
    return c === 0x0a || c === 0x0d;
  }

  /**
   * Take back the end of the unmatched slice before the current match, from
   * `index` on. The trigger's output then has to cover it.
   * @returns `false` if that part of the input is not pending any more
   */
  retract(index: number): boolean {
    if (index < this.tailStart || index > this.tailEnd) {
      return false;
    }
    this.tailEnd = index;
    return true;
  }

  /**
   * The output of the current trigger covers the input up to `end`, which may
   * lie past the end of its match or before it. Scanning goes on from `end`.
   * @param m the matching context of the trigger
   */
  consume(m: { readonly index: number; jump(n: number): void }, end: number): void {
    m.jump(end - m.index);
    this.consumedEnd = end;
  }

  /**
   * Write output after the unmatched text before the current match. A trigger
   * that writes or adds a token cannot retract any more.
   */
  write(s: string): void {
    this.flushTail();
    this.append(s);
  }

  private append(s: string): void {
    if (this.pending === null) {
      this.out += s;
    } else {
      this.pending.parts.push(s);
    }
  }

  /**
   * Add a token whose output is decided at the end of the paragraph.
   * @param out output of a fixed token
   */
  addPending(construction: PairedConstruction, start: number, text: string, out?: string): void {
    this.flushTail();
    const fixed = out !== undefined;
    const token: PendingToken = { construction, start, text, fixed, out: out ?? text };
    this.pending ??= { parts: [], tokens: [] };
    this.pending.parts.push(token);
    this.pending.tokens.push(token);
  }

  /** Resolve the pending tokens: the paragraph ends before the next output. */
  endParagraph(): void {
    if (this.pending === null) {
      return;
    }
    this.flushTail();
    const { parts, tokens } = this.pending;
    this.syntax.paired.forEach((construction) => {
      const own = tokens.filter((token) => token.construction === construction);
      if (own.length > 0) {
        construction.resolve(own, this);
      }
    });
    let out = '';
    for (const part of parts) {
      out += typeof part === 'string' ? part : part.out;
    }
    this.pending = null;
    this.out += out;
  }

  private flushTail(): void {
    if (this.tailEnd > this.tailStart) {
      this.append(this.input.slice(this.tailStart, this.tailEnd));
    }
    this.tailStart = this.tailEnd;
  }

  // UnionReplacer.ReplacementBuilder

  addSubjectSlice(_subject: string, start: number, end: number): void {
    // UnionReplacer writes the input after the match up to where the trigger
    // jumped, as if it were not matched
    this.tailStart = Math.max(start, this.consumedEnd);
    this.tailEnd = end;
  }

  addReplacedString(s: string): void {
    this.flushTail();
    if (s !== '') {
      this.append(s);
    }
  }

  build(): string {
    // decided before the tail is written, which tells what was left unmatched
    const end = this.syntax.atEnd(this);
    this.flushTail();
    if (end !== '') {
      this.append(end);
    }
    this.endParagraph();
    return this.out;
  }
}
