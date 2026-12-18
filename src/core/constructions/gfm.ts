/**
 * GFM extensions: strikethrough, table cell pipes and extended autolinks.
 */
import { escapeEach } from '../chars.ts';
import type { Run } from '../Run.ts';
import { matchedText, type MatchingContext, type Trigger } from '../Trigger.ts';

/**
 * Tilde runs. With `optimizeForDoubleTilde`, only a run of two tildes can be
 * a delimiter, as cmark-gfm parses it with the `double_tilde` option, and one
 * escape breaks it. A tilde at the start or the end of the input could still
 * join one outside it.
 * https://github.github.com/gfm/#strikethrough-extension-
 */
export const tildeRun: Trigger = {
  pattern: /~+/,
  first: '~',
  recognize(this: Run, m: MatchingContext): string {
    const run = matchedText(m);
    if (this.options.strikethrough?.optimizeForDoubleTilde !== true) {
      return escapeEach(run);
    }
    const start = m.index;
    let mid = run;
    let lead = '';
    let trail = '';
    if (start === 0) {
      lead = `\\${mid.charAt(0)}`;
      mid = mid.substring(1);
    }
    if (start + run.length >= this.input.length && mid.length > 0) {
      trail = `\\${mid.charAt(mid.length - 1)}`;
      mid = mid.slice(0, -1);
    }
    if (mid.length === 2) {
      mid = `\\${mid}`;
    }
    return `${lead}${mid}${trail}`;
  },
};

/**
 * A pipe separates table cells within a table.
 * https://github.github.com/gfm/#tables-extension-
 */
export const tablePipe: Trigger = {
  pattern: /\|/,
  first: '|',
  recognize(this: Run): string {
    return this.context.inTable ? '\\|' : '|';
  },
};

/**
 * Placeholder for the extended autolink construction: it finds the starts
 * where 0.2 looks for a URL (the scheme is checked backwards from `:`) and
 * changes nothing yet. It is here so that the scanner pays for these
 * triggers in the benchmark.
 * https://github.github.com/gfm/#autolinks-extension-
 */
export const autolinkStart: Trigger = {
  pattern: /:(?=\/\/)|www\./,
  first: ':w',
  recognize: (m) => matchedText(m),
};
