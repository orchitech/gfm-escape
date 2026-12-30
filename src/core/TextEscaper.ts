/**
 * Escaper of the text syntax: a scanner of short triggers and a run that
 * collects the output and waits with pending tokens until the end of the
 * paragraph.
 */
import UnionReplacer from 'union-replacer';
import { backtickRun, codeSpanPairs } from './constructions/codeSpan.ts';
import { emphasisRun } from './constructions/emphasis.ts';
import { urlAutolink, wwwAutolink } from './constructions/autolink.ts';
import { tablePipe, tildeRun } from './constructions/gfm.ts';
import {
  backslash,
  characterReference,
  inlineCharacter,
  unfinishedCharacterReference,
} from './constructions/inline.ts';
import {
  bracketPairs,
  endsWithImageMarker,
  imageMarkerAtEnd,
  linkBracket,
} from './constructions/link.ts';
import {
  blockStartFirstCharacters,
  blockStartPattern,
  hardLineBreakBefore,
  lineEnding,
  neutralizeBlockStart,
} from './constructions/lineStart.ts';
import {
  resolveOptions,
  type EscapeContext,
  type ResolvedOptions,
  type TextOptions,
} from './options.ts';
import { Run, type RunSyntax } from './Run.ts';
import type { Trigger } from './Trigger.ts';

const TEXT_SYNTAX: RunSyntax = {
  paired: [codeSpanPairs, bracketPairs],
  atEnd: (run) => imageMarkerAtEnd(run) || hardLineBreakBefore(run, run.input.length),
};

const SPACE = 0x20;

export class TextEscaper {
  readonly options: ResolvedOptions;
  private readonly firstLine: RegExp;
  private readonly firstLineStarts: Uint8Array;
  private readonly pretest: RegExp;
  private readonly replacer: UnionReplacer;

  constructor(opts?: TextOptions) {
    const options = resolveOptions(opts);
    this.options = options;
    const blockStart = blockStartPattern(options.table);
    this.firstLine = new RegExp(blockStart, 'y');
    this.firstLineStarts = blockStartFirstCharacters(options.table);
    const triggers: Trigger[] = [
      lineEnding(blockStart),
      backslash,
      characterReference,
      unfinishedCharacterReference,
      inlineCharacter,
      linkBracket,
      backtickRun,
      emphasisRun,
    ];
    if (options.strikethrough) {
      triggers.push(tildeRun);
    }
    if (options.table) {
      triggers.push(tablePipe);
    }
    if (options.extAutolink) {
      triggers.push(urlAutolink, wwwAutolink);
    }
    this.pretest = new RegExp(`[${triggers.map((t) => t.first).join('')}]`);
    this.replacer = new UnionReplacer(triggers.map((t) => [t.pattern, t.recognize, true]), 'g');
  }

  escape(input: string, context: EscapeContext = {}): string {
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
    // Most text nodes have nothing to escape. Two spaces and `!` at the end
    // are the only things that need no trigger.
    if (from === 0 && !this.pretest.test(input) && !endsWithImageMarker(input)) {
      const n = input.length;
      if (n < 2 || input.charCodeAt(n - 1) !== SPACE || input.charCodeAt(n - 2) !== SPACE) {
        return input;
      }
    }
    const run = new Run(input, this.options, context, TEXT_SYNTAX);
    if (marker !== '') {
      run.write(marker);
    }
    return this.replacer.replace(input, run, run, from);
  }
}
