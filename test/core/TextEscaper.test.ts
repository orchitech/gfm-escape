import { describe, expect, it } from 'vitest';
import { TextEscaper, type EscapeContext, type TextOptions } from '../../src/core/index.ts';

function escape(input: string, options: TextOptions = {}, context: EscapeContext = {}): string {
  return new TextEscaper(options).escape(input, context);
}

describe('TextEscaper', () => {
  it('returns text without Markdown unchanged', () => {
    const input = 'plain words';
    expect(escape(input)).toBe(input);
  });

  it.each([
    ['a *b* _c_', 'a \\*b\\* \\_c\\_'],
    ['[a](b) <c>', '\\[a\\](b) \\<c\\>'],
    ['\\* &amp; &#42;', '\\\\\\* \\&amp; \\&#42;'],
    ['&AMP; &Auml; &#X2A;', '\\&AMP; \\&Auml; \\&#X2A;'],
    ['snake_case_name', 'snake_case_name'],
    ['a\\', 'a\\\\'],
  ])('escapes inline constructs: %j', (input, expected) => {
    expect(escape(input)).toBe(expected);
  });

  describe('the end of a fragment', () => {
    it.each([
      ['Hello!', 'Hello\\!'],
      ['!', '\\!'],
      ['a!!', 'a!\\!'],
      ['*a*!', '\\*a\\*\\!'],
      ['# a!', '\\# a\\!'],
      ['a\\!', 'a\\\\\\!'],
      ['a@x.cz!', 'a@x.cz\\!'],
    ])('escapes `!`, as a link may follow: %j', (input, expected) => {
      expect(escape(input)).toBe(expected);
    });

    it.each([
      ['&', '\\&'],
      ['AT&', 'AT\\&'],
      ['x &amp', 'x \\&amp'],
      ['&frac12', '\\&frac12'],
      ['&#', '\\&#'],
      ['&#38', '\\&#38'],
      ['&#x', '\\&#x'],
      ['&#X2a', '\\&#X2a'],
      ['&&', '&\\&'],
    ])('escapes `&` that the text after it could complete: %j', (input, expected) => {
      expect(escape(input)).toBe(expected);
    });

    it.each([
      'Hello! ', 'a ! b', 'R&D ', 'a & b', '&12', '&a-b', '&#a', '&#123456789', '&#x123456789', '&#xg',
    ])('leaves text that nothing after it can complete: %j', (input) => {
      expect(escape(input)).toBe(input);
    });

    it.each(['Hello!', 'a_b!', 'AT&', 'x &amp', '&#38'])('is left alone when isolated: %j', (input) => {
      expect(escape(input, {}, { isolated: true })).toBe(input);
    });

    it('leaves `!` after an autolink, which would take in a link that follows', () => {
      expect(escape('www.x.cz!', { extAutolink: true })).toBe('www.x.cz!');
      expect(escape('see https://x.cz/a_b!', { extAutolink: true })).toBe('see https://x.cz/a_b!');
      expect(escape('https://x.cz/a<b!', { extAutolink: true })).toBe('<https://x.cz/a>\\<b\\!');
    });
  });

  describe('block starts', () => {
    it('escapes them at the start of every line', () => {
      expect(escape('# a\n> b\n- c\n1. d')).toBe('\\# a\n\\> b\n\\- c\n1\\. d');
    });

    it.each([
      ['a\n-', 'a\n\\-'],
      ['a\n--', 'a\n\\--'],
      ['a\n---', 'a\n\\---'],
      ['a\n-- \nb', 'a\n\\-- \nb'],
      ['a\r\n--\t', 'a\r\n\\--\t'],
      ['a\n--  \nb', 'a\n\\--  <!-- spaces -->\nb'],
      ['--', '\\--'],
    ])('escapes a setext underline of any number of hyphens (B28): %j', (input, expected) => {
      expect(escape(input)).toBe(expected);
    });

    it.each(['a\n--b', 'a\n-- b', 'a\n--=', 'a --'])('leaves hyphens that are not a setext underline: %j', (input) => {
      expect(escape(input)).toBe(input);
    });

    it('leaves the first line alone when the input does not start a line', () => {
      expect(escape('# a\n# b', {}, { atLineStart: false })).toBe('# a\n\\# b');
    });

    it.each([
      ['---  \na', '\\---  <!-- spaces -->\na'],
      ['---  \r\na', '\\---  <!-- spaces -->\r\na'],
      ['--- \t  \na', '\\--- \t  <!-- spaces -->\na'],
      ['===  \n***  \na', '\\===  <!-- spaces -->\n\\***  <!-- spaces -->\na'],
      ['- | -  \na', '\\- \\| -  <!-- spaces -->\na'],
      ['a\n|-|  \nb', 'a\n\\|-\\|  <!-- spaces -->\nb'],
      ['---  ', '\\---  <!-- spaces -->'],
    ])('keep the two spaces after them from making a hard line break (B24): %j', (input, expected) => {
      expect(escape(input, { table: true })).toBe(expected);
    });

    it.each(['--- ', '---\t', '---  \t', '=== \na'])('need nothing after other white space: %j', (input) => {
      expect(escape(input)).toBe(`\\${input}`);
    });
  });

  describe('code spans', () => {
    it('escapes every backtick run in a fragment, as a partner may be outside', () => {
      expect(escape('don`t')).toBe('don\\`t');
    });

    it('escapes only runs with a partner of the same length when isolated', () => {
      expect(escape('a `b` c', {}, { isolated: true })).toBe('a \\`b\\` c');
      expect(escape('don`t', {}, { isolated: true })).toBe('don`t');
    });

    it('escapes a code fence at the start of a line when isolated', () => {
      expect(escape('```a', {}, { isolated: true })).toBe('\\`\\`\\`a');
      expect(escape('x\n````', {}, { isolated: true })).toBe('x\n\\`\\`\\`\\`');
      expect(escape('```a`', {}, { isolated: true })).toBe('```a`');
      expect(escape('```a', {}, { isolated: true, atLineStart: false })).toBe('```a');
    });

    it('escapes a single backtick when isolated if an escaped one could end its code span', () => {
      expect(escape('a`b ``c``', {}, { isolated: true })).toBe('a\\`b \\`\\`c\\`\\`');
      expect(escape('a`b\n```', {}, { isolated: true })).toBe('a\\`b\n\\`\\`\\`');
    });
  });

  describe('link brackets', () => {
    it('escapes every bracket in a fragment, as a partner may be outside', () => {
      expect(escape('a [b')).toBe('a \\[b');
      expect(escape('a] b')).toBe('a\\] b');
    });

    it.each([
      ['[a](b)', '\\[a\\](b)'],
      ['see [1] here', 'see \\[1\\] here'],
      ['[a]: /url', '\\[a\\]: /url'],
      ['[^1]', '\\[^1\\]'],
      ['[a]b]', '\\[a\\]b\\]'],
      ['[a[b]', '\\[a\\[b\\]'],
      ['\\[a]', '\\\\\\[a\\]'],
      ['a [b', 'a [b'],
      ['a] b [c', 'a] b [c'],
      ['[a\n\nb]', '[a\n\nb]'],
    ])('escapes only a pair when isolated: %j', (input, expected) => {
      expect(escape(input, {}, { isolated: true })).toBe(expected);
    });

    it('escapes every bracket in link text and image description, as the brackets around are partners', () => {
      expect(escape('a [b', {}, { isolated: true, inLink: true })).toBe('a \\[b');
      expect(escape('a ]b', {}, { isolated: true, inImage: true })).toBe('a \\]b');
    });
  });

  describe('strikethrough', () => {
    it('escapes every tilde by default', () => {
      expect(escape('~a~ ~~b~~', { strikethrough: true })).toBe('\\~a\\~ \\~\\~b\\~\\~');
    });

    it('breaks only double tildes for a renderer that needs two', () => {
      const options = { strikethrough: { optimizeForDoubleTilde: true } };
      expect(escape('~a~ ~~b~~', options)).toBe('\\~a~ \\~~b~\\~');
    });

    it('escapes a tilde fence on any line (B18)', () => {
      const options = { strikethrough: { optimizeForDoubleTilde: true } };
      expect(escape('x\n~~~a', options)).toBe('x\n\\~\\~~a');
    });
  });
});
