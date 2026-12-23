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

  describe('block starts', () => {
    it('escapes them at the start of every line', () => {
      expect(escape('# a\n> b\n- c\n1. d')).toBe('\\# a\n\\> b\n\\- c\n1\\. d');
    });

    it('leaves the first line alone when the input does not start a line', () => {
      expect(escape('# a\n# b', {}, { atLineStart: false })).toBe('# a\n\\# b');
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
