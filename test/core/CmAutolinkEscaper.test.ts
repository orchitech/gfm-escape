import { describe, expect, it } from 'vitest';
import {
  CmAutolinkEscaper,
  type CmAutolinkOptions,
  type EscapeContext,
} from '../../src/core/index.ts';

function escape(input: string, options: CmAutolinkOptions = {}, context: EscapeContext = {}) {
  return new CmAutolinkEscaper(options).escape(input, context);
}

describe('CmAutolinkEscaper', () => {
  describe('escape', () => {
    it('keeps a URL or an e-mail address without specials', () => {
      for (const input of ['http://x.cz/a_b*c~d?e=f&g=h#i[j](k)\\l', 'joe.average@example.org']) {
        expect(escape(input)).toBe(input);
      }
    });

    it.each([
      ['http://x.cz/a b', 'http://x.cz/a%20b'],
      ['http://x.cz/a<b>c', 'http://x.cz/a%3Cb%3Ec'],
      ['http://x.cz/a\tb\nc\r\n', 'http://x.cz/a%09b%0Ac%0D%0A'],
      ['http://x.cz/\u0000\u0001\u001f\u007f', 'http://x.cz/%00%01%1F%7F'],
      ['http://x.cz/\u00a0\u2028\u3000', 'http://x.cz/%C2%A0%E2%80%A8%E3%80%80'],
    ])('percent-encodes whitespace, control characters, `<` and `>`: %j', (input, expected) => {
      expect(escape(input)).toBe(expected);
    });

    it('escapes `&` of a character reference', () => {
      expect(escape('http://x.cz/?a=&amp;&AMP;&#35;&#X23;&frac12;&b'))
        .toBe('http://x.cz/?a=&amp;amp;&amp;AMP;&amp;#35;&amp;#X23;&amp;frac12;&b');
    });

    it('escapes pipes in a table with tables on', () => {
      expect(escape('http://x.cz/a|b', { table: true }, { inTable: true })).toBe('http://x.cz/a\\|b');
      expect(escape('http://x.cz/a|b', { table: true })).toBe('http://x.cz/a|b');
      expect(escape('http://x.cz/a|b', {}, { inTable: true })).toBe('http://x.cz/a|b');
    });
  });

  describe('isEncodable', () => {
    it.each([
      'http://www.orchi.tech',
      'HTTP://orchi.tech',
      'HtTpS://orchi.tech',
      'FTP://kernel.org',
      'joe.average@example.org',
      'joe@example',
      'joe?!@example.org',
    ])('takes a URL with an autolinked scheme or an e-mail address: %j', (input) => {
      expect(CmAutolinkEscaper.isEncodable(input)).toBe(true);
    });

    it.each([
      'www.orchi.tech',
      'http:/orchi.tech',
      'xttp://orchi.tech',
      '://orchi.tech',
      'mailto:dont-call-me-mailto@example.org',
      'joe@-example.org',
    ])('refuses anything else: %j', (input) => {
      expect(CmAutolinkEscaper.isEncodable(input)).toBe(false);
    });

    it.each([
      '?joe@example.org',
      '!joe@example.org',
    ])('refuses an e-mail address that would start an HTML block at the start of a line (B21): %j', (input) => {
      expect(CmAutolinkEscaper.isEncodable(input)).toBe(false);
    });
  });

  describe('wouldBeUnaltered', () => {
    it.each([
      'http://www.orchi.tech/foo/',
      'http://www.orchi.tech/foo&bar=1',
      'http://www.orchi.tech/a|b',
    ])('is true for an input escape() leaves as it is: %j', (input) => {
      expect(CmAutolinkEscaper.wouldBeUnaltered(input)).toBe(true);
      expect(escape(input)).toBe(input);
    });

    it.each([
      'http://www.orchi.tech/foo bar/',
      'http://www.orchi.tech/foo&amp;bar/',
      'http://www.orchi.tech/foo&frac12;bar/',
      'http://www.orchi.tech/foo<bar/',
      'http://www.orchi.tech/foo\u0001bar/',
      'http://www.orchi.tech/foo\u007fbar/',
    ])('is false for an input escape() changes: %j', (input) => {
      expect(CmAutolinkEscaper.wouldBeUnaltered(input)).toBe(false);
      expect(escape(input)).not.toBe(input);
    });
  });
});
