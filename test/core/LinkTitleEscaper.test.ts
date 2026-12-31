import { describe, expect, it } from 'vitest';
import {
  LinkTitleEscaper,
  type EscapeContext,
  type LinkTitle,
  type LinkTitleOptions,
  type TitleDelimiter,
} from '../../src/core/index.ts';

function escape(input: string, options: LinkTitleOptions = {}, context: EscapeContext = {}) {
  return new LinkTitleEscaper(options).escape(input, context);
}

function write({ start, content, end }: LinkTitle): string {
  return `${start}${content}${end}`;
}

describe('LinkTitleEscaper', () => {
  describe('delimiters', () => {
    it('keeps the content and uses `"` when the input has no delimiter', () => {
      expect(escape('a *b* [c](d) <e>')).toEqual({
        delimiter: '"',
        start: '"',
        end: '"',
        content: 'a *b* [c](d) <e>',
      });
    });

    it.each([
      ['a "b"', '\'a "b"\''],
      ['a "b" \'c\'', '(a "b" \'c\')'],
      ['("\'a\'")', '"(\\"\'a\'\\")"'],
      ['"a" \'b\'\'', '("a" \'b\'\')'],
    ])('picks the one with the fewest escapes, the first on a tie: %j', (input, expected) => {
      expect(write(escape(input))).toBe(expected);
    });

    it('returns `()` as the delimiter and its parentheses as start and end', () => {
      expect(escape('"a" \'b\'')).toMatchObject({ delimiter: '()', start: '(', end: ')' });
    });

    it.each([
      [{ delimiters: '"' } as const, '"a\\"b"'],
      [{ delimiters: ['\''] } as const, '\'a"b\''],
      [{ delimiters: '()' } as const, '(a"b)'],
    ])('uses the only one allowed: %j', (linkTitle, expected) => {
      expect(write(escape('a"b', { linkTitle }))).toBe(expected);
    });

    it('picks from those allowed, in their order', () => {
      expect(write(escape('a', { linkTitle: { delimiters: ['()', '"'] } }))).toBe('(a)');
      expect(write(escape('a(b)', { linkTitle: { delimiters: ['()', '"'] } }))).toBe('"a(b)"');
    });

    it('escapes those always escaped and prefers them, as they add no escape', () => {
      const linkTitle = { alwaysEscapeDelimiters: ['()'] } as const;
      expect(write(escape('("\'a\'")', { linkTitle }))).toBe('(\\("\'a\'"\\))');
      expect(write(escape('(a) "b" \'c\'', { linkTitle }))).toBe('(\\(a\\) "b" \'c\')');
      expect(write(escape('(a) "b" \'c\'', { linkTitle: { alwaysEscapeDelimiters: ['\''] } })))
        .toBe('\'(a) "b" \\\'c\\\'\'');
    });

    it('picks the first allowed among those always escaped', () => {
      const linkTitle = { alwaysEscapeDelimiters: ['"', '\''] } as const;
      expect(write(escape('"a" \'b\'', { linkTitle }))).toBe('"\\"a\\" \\\'b\\\'"');
    });

    it('gives the defaults for an option that is not an object', () => {
      expect(write(escape('a "b"', { linkTitle: true }))).toBe('\'a "b"\'');
      expect(write(escape('a "b"', { linkTitle: false }))).toBe('\'a "b"\'');
    });

    it('gives the defaults for null, which the types refuse (B25)', () => {
      const linkTitle = null as unknown as undefined;
      expect(write(escape('a "b"', { linkTitle }))).toBe('\'a "b"\'');
    });

    it('refuses an empty list', () => {
      expect(() => new LinkTitleEscaper({ linkTitle: { delimiters: [] } }))
        .toThrow(/^linkTitle\.delimiters must name at least one delimiter\.$/);
    });
  });

  describe('a backslash at the end of a title (B17, B27)', () => {
    it.each<[TitleDelimiter, string, string]>([
      ['"', '"a&#92;"', '"a\\\\&#92;"'],
      ['\'', '\'a&#92;\'', '\'a\\\\&#92;\''],
      ['()', '(a&#92;)', '(a\\\\&#92;)'],
    ])('is written as a character reference in %s', (delimiters, one, two) => {
      // cmark-gfm reads `\\"` as `\` and an escaped `"`, so the title would
      // run up to a later `"`
      expect(write(escape('a\\', { linkTitle: { delimiters } }))).toBe(one);
      expect(write(escape('a\\\\', { linkTitle: { delimiters } }))).toBe(two);
    });

    it('makes no difference when picking the delimiter', () => {
      expect(write(escape('a\\'))).toBe('"a&#92;"');
      expect(write(escape('"a" \'b\\'))).toBe('("a" \'b&#92;)');
    });

    it('is not at the end when a line ending follows', () => {
      expect(write(escape('a\\\n', { linkTitle: { delimiters: '()' } }))).toBe('(a\\\\&#10;)');
    });
  });

  describe('escapes', () => {
    it.each([
      ['a\\(b', 'a\\\\(b'],
      ['a\\"b', 'a\\\\\\"b'],
      ['a\\b', 'a\\b'],
      ['a\\\nb', 'a\\\\&#10;b'],
    ])('a backslash before ASCII punctuation or a line ending: %j', (input, expected) => {
      expect(escape(input, { linkTitle: { delimiters: '"' } }).content).toBe(expected);
    });

    it('`&` of a character reference', () => {
      expect(escape('&amp; &AMP; &#35; &#X23; & a&b;c').content)
        .toBe('&amp;amp; &amp;AMP; &amp;#35; &amp;#X23; & a&amp;b;c');
    });

    it('writes line endings as character references', () => {
      expect(escape('a\r\nb\rc\nd\n\ne').content).toBe('a&#13;&#10;b&#13;c&#10;d&#10;&#10;e');
    });

    it('leaves U+2028 and U+2029, which are not line endings', () => {
      const input = 'a\u2028# b\u2029- c';
      expect(escape(input).content).toBe(input);
    });

    it('escapes pipes in a table with tables on', () => {
      expect(escape('a|b', { table: true }, { inTable: true }).content).toBe('a\\|b');
      expect(escape('a|b', { table: true }).content).toBe('a|b');
      expect(escape('a|b', {}, { inTable: true }).content).toBe('a|b');
    });
  });

  describe('block starts, as 0.2 escapes them', () => {
    it.each([
      ['# a', '\\# a'],
      ['1) a', '1\\) a'],
      ['---', '\\---'],
      ['a\n# b', 'a&#10;\\# b'],
      ['a\r\n- b', 'a&#13;&#10;\\- b'],
      ['a\r===', 'a&#13;\\==='],
      ['a\n> b', 'a&#10;> b'],
      ['#a\n-a', '#a&#10;-a'],
      ['---  \n===  ', '\\---  &#10;\\===  '],
    ])('at the start and after a line ending: %j', (input, expected) => {
      expect(escape(input).content).toBe(expected);
    });

    it('not at the start when the input does not start a line', () => {
      expect(escape('# a\n# b', {}, { atLineStart: false }).content).toBe('# a&#10;\\# b');
    });

    it('a table delimiter row with tables on', () => {
      expect(escape('a\n- | -', { table: true }).content).toBe('a&#10;\\- \\| -');
      expect(escape('|-|', { table: true }).content).toBe('\\|-\\|');
      expect(escape('|-|').content).toBe('|-|');
    });
  });
});
