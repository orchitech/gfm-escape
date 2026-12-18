import { describe, expect, it } from 'vitest';
import { TextEscaper, type EscapeContext, type TextOptions } from '../../src/core/index.ts';

const OPTIONS: TextOptions = { strikethrough: { optimizeForDoubleTilde: true }, extAutolink: true };

function escape(input: string, options = OPTIONS, context: EscapeContext = {}): string {
  return new TextEscaper(options).escape(input, context);
}

describe('extended autolinks', () => {
  it.each([
    ['see https://orchi.tech/a_b*c ok', 'see https://orchi.tech/a_b*c ok'],
    ['see www.orchi.tech/*x*y ok', 'see www.orchi.tech/*x*y ok'],
    ['www.orchi.tech/a_(b), ok', 'www.orchi.tech/a_(b), ok'],
  ])('keep a link as it is: %j', (input, expected) => {
    expect(escape(input)).toBe(expected);
  });

  it.each([
    ['https://orchi.tech/a*', 'https://orchi.tech/a&ast;'],
    ['https://orchi.tech/a<b', '<https://orchi.tech/a>\\<b'],
    ['www.orchi.tech/a<b', 'www.orchi.tech/a<!-- -->\\<b'],
    ['www.orchi.tech>b', 'www.orchi.tech<!-- -->\\>b'],
    ['www.orchi.tech/&amp;.', 'www.orchi.tech/&amp&semi;.'],
  ])('end a link whose trail cmark-gfm would take in: %j', (input, expected) => {
    expect(escape(input)).toBe(expected);
  });

  it('tries the allowed transformations in their order', () => {
    const input = '*https://orchi.tech,*';
    const commonmarkFirst = { extAutolink: { allowedTransformations: ['commonmark' as const, 'entities' as const] } };
    expect(escape(input, commonmarkFirst)).toBe('\\*<https://orchi.tech>,\\*');
    expect(escape(input, { extAutolink: { allowedTransformations: [] } })).toBe('\\*https://orchi.tech<!-- -->,\\*');
    const www = { extAutolink: { allowedTransformations: ['commonmark' as const], allowAddHttpScheme: true } };
    expect(escape('www.orchi.tech/a<b', www)).toBe('<http://www.orchi.tech/a>\\<b');
  });

  it('breaks links when asked to', () => {
    expect(escape('https://orchi.tech', { extAutolink: { breakUrl: true } })).toBe('https://<!-- -->orchi.tech');
    expect(escape('www.orchi.tech', { extAutolink: { breakWww: true, breaker: '<x>' } })).toBe('www.<x>orchi.tech');
  });

  describe('starts', () => {
    it.each([
      ['a www.x.cz/_', 'a www.x.cz/&lowbar;'],
      ['(www.x.cz/_', '(www.x.cz/&lowbar;'],
      ['~~www.x.cz/_', '\\~~www.x.cz/&lowbar;'],
      ['awww.x.cz/_', 'awww.x.cz/\\_'],
      ['.www.x.cz/_', '.www.x.cz/\\_'],
    ])('take a www autolink after whitespace and `*_~(` only: %j', (input, expected) => {
      expect(escape(input)).toBe(expected);
    });

    it.each([
      ['1http://x.cz/_', '1http://x.cz/&lowbar;'],
      ['.HTTPS://x.cz/_', '.HTTPS://x.cz/&lowbar;'],
      ['ahttp://x.cz/_', 'ahttp://x.cz/\\_'],
      ['mailto://x.cz/_', 'mailto://x.cz/\\_'],
      ['http://_x.cz/_', 'http://\\_x.cz/\\_'],
    ])('take a scheme of letters alone, with a host character after it: %j', (input, expected) => {
      expect(escape(input)).toBe(expected);
    });

    it('escapes a literal backslash before an inserted `<` (B14)', () => {
      expect(escape('\\https://x.cz/a~')).toBe('\\\\<https://x.cz/a>\\~');
    });
  });

  describe('domains', () => {
    // The exception for more than ten dots is in gfm.14, not in gfm.0.
    it.each([
      ['www.a_b.c.d/*x*y ok', 'www.a_b.c.d/*x*y ok'],
      ['www.a.b_c.d/*x*y ok', 'www.a.b_c.d/\\*x\\*y ok'],
      ['www.a.b.c_d/*x*y ok', 'www.a.b.c_d/\\*x\\*y ok'],
      [`www.${'a_b.'.repeat(11)}c/*x*y ok`, `www.${'a_b.'.repeat(11)}c/*x*y ok`],
    ])('reject an underscore in the last two segments, unless there are more than ten dots: %j', (input, expected) => {
      expect(escape(input)).toBe(expected);
    });

    it('ends the domain at a non-ASCII character, as cmark-gfm reads bytes', () => {
      expect(escape('http://é_x.y_z/*x*y ok')).toBe('http://é_x.y_z/*x*y ok');
    });

    it('breaks the start of a rejected domain whose escapes would make a link', () => {
      // cmark-gfm skips a backslash in a domain, so `\\` ends the domain before `_`
      expect(escape('www.a\\_b.c ok')).toBe('www&period;a\\\\\\_b.c ok');
      expect(escape('http://a\\_b.c ok')).toBe('http&colon;//a\\\\\\_b.c ok');
    });
  });

  describe('at the end of a paragraph', () => {
    // cmark-gfm does not look at the last character of a paragraph for the domain
    it('ends a link before an underscore the same way whether the paragraph ends or not (B19)', () => {
      expect(escape('_www.a.com_')).toBe('\\_www.a.com&lowbar;');
      expect(escape('_www.a.com_', OPTIONS, { isolated: true })).toBe('\\_www.a.com&lowbar;');
      expect(escape('_http://a.com_')).toBe('\\_http://a.com&lowbar;');
      expect(escape('_www.a.com_\n\nx')).toBe('\\_www.a.com&lowbar;\n\nx');
    });

    it('keeps a link that is text if the paragraph ends, when its text needs no escape', () => {
      expect(escape('see www.my_site.com.')).toBe('see www.my_site.com.');
      expect(escape('see www.my_site.com.', OPTIONS, { isolated: true })).toBe('see www.my_site.com.');
    });

    it('breaks the start of such a link when its text needs escapes', () => {
      expect(escape('www.x.__a__.c.')).toBe('www&period;x.\\_\\_a\\_\\_.c.');
      expect(escape('www.x.__a__.c.', OPTIONS, { isolated: true })).toBe('www.x.\\_\\_a\\_\\_.c.');
    });
  });

  describe('contexts', () => {
    it('escapes a link as text in a link or an image, where cmark-gfm does not autolink', () => {
      expect(escape('www.a.cz/*x*y', OPTIONS, { inLink: true })).toBe('www.a.cz/\\*x\\*y');
      expect(escape('www.a.cz/*x*y', OPTIONS, { inImage: true })).toBe('www.a.cz/\\*x\\*y');
      expect(escape('www.a.cz/*x*y', { extAutolink: { inImage: true } }, { inImage: true }))
        .toBe('www.a.cz/*x*y');
    });

    it('escapes pipes of a link in a table cell', () => {
      expect(escape('www.a.cz/a|b*', { extAutolink: true, table: true }, { inTable: true }))
        .toBe('www.a.cz/a\\|b&ast;');
    });

    it('escapes an unclosed bracket before a link of an isolated input, as cmark-gfm would not autolink after it', () => {
      expect(escape('[x www.a.cz/*y*z', OPTIONS, { isolated: true })).toBe('\\[x www.a.cz/*y*z');
      expect(escape('[x https://a.cz/*y*z', OPTIONS, { isolated: true }))
        .toBe('\\[x https://a.cz/*y*z');
      expect(escape('www.a.cz/*y*z [x', OPTIONS, { isolated: true })).toBe('www.a.cz/*y*z [x');
      expect(escape('[x www.a.cz/[y] z', OPTIONS, { isolated: true })).toBe('\\[x www.a.cz/[y] z');
    });

    it('leaves an unclosed bracket before a CommonMark autolink of an isolated input', () => {
      const options = { extAutolink: { allowedTransformations: ['commonmark' as const] } };
      expect(escape('[x https://a.cz/a<b', options, { isolated: true }))
        .toBe('[x <https://a.cz/a>\\<b');
    });

    it('counts backticks of a link for code spans of an isolated input', () => {
      expect(escape('`x www.a.cz/`', OPTIONS, { isolated: true })).toBe('\\`x www.a.cz/`');
      expect(escape('x www.a.cz/`', OPTIONS, { isolated: true })).toBe('x www.a.cz/`');
    });
  });
});
