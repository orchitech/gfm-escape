import { describe, expect, it } from 'vitest';
import type { GfmEscape as Escaper } from '../tools/builds.ts';
import GfmEscape from './gfmEscape.ts';

// Inputs of this length take seconds with quadratic matching, while ordinary
// prose of the same length takes a few milliseconds.
const N = 50000;
const LIMIT_MS = 150;

function fastestRunMs(fn: () => void): number {
  let best = Infinity;
  for (let i = 0; i < 3 && best >= LIMIT_MS; i++) {
    const start = process.hrtime.bigint();
    fn();
    best = Math.min(best, Number(process.hrtime.bigint() - start) / 1e6);
  }
  return best;
}

function describeLinearTime(suite: string, escaper: Escaper, cases: Record<string, string>): void {
  describe(suite, () => {
    for (const [name, input] of Object.entries(cases)) {
      it(`escapes ${name} in linear time`, () => {
        const ms = fastestRunMs(() => escaper.escape(input, {}, {}));
        expect(ms, `${input.length} chars took ${ms.toFixed(0)} ms`).toBeLessThan(LIMIT_MS);
      });
    }
  });
}

describeLinearTime('linear time: ext autolinks', new GfmEscape({ extAutolink: true }), {
  'prose with links': 'See www.example.com/a_b or me@example.com. '.repeat(N / 40),
  'a long word': 'a'.repeat(N),
  'a long word with dots': 'a.'.repeat(N / 2),
  'a long word with hyphens': 'a-'.repeat(N / 2),
  'a long word with underscores': 'a_'.repeat(N / 2),
  'an invalid www domain': `www.${'a.'.repeat(N / 2)}_`,
  'an invalid URL domain': `http://${'a.'.repeat(N / 2)}_x`,
  'a URL with a long punctuation run': `http://x${'!'.repeat(N)}x`,
  'a www link with a long punctuation run': `www.x.com/${'.,'.repeat(N / 2)}x`,
});

describeLinearTime('linear time: text', new GfmEscape(), {
  'a long run of ampersands': '&'.repeat(N),
  'many unfinished entity names': '&a'.repeat(N / 2),
  'a long unfinished entity name': `&${'a'.repeat(N)}`,
  'a long run of exclamation marks': '!'.repeat(N),
  'a thematic break lookalike with long space padding': `---${' '.repeat(N)}x`,
  'a long thematic break lookalike': `${'- '.repeat(N / 2)}x`,
  'a setext underline lookalike with long space padding': `===${' '.repeat(N)}x`,
});

describeLinearTime('linear time: tables', new GfmEscape({ table: true }), {
  'a delimiter row lookalike with long space padding': `|-:${' '.repeat(N)}x`,
  'a delimiter row lookalike with long tab padding': `|-:${'\t'.repeat(N)}x`,
  'a delimiter row lookalike with long mixed padding': `- ${' \t'.repeat(N / 2)}|x`,
  'a long delimiter row': `${'| :-: '.repeat(N / 6)}|`,
});

describeLinearTime('linear time: code spans', new GfmEscape({}, GfmEscape.Syntax.codeSpan), {
  'a long word after a space': ` ${'a'.repeat(N)}`,
  'long contents after a space': ` ${'a '.repeat(N / 2)}x`,
});
