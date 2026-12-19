import { describe, expect, it } from 'vitest';
import {
  LinkDestinationEscaper,
  type EscapeContext,
  type LinkDestinationOptions,
} from '../../src/core/index.ts';

function escape(input: string, options: LinkDestinationOptions = {}, context: EscapeContext = {}) {
  return new LinkDestinationEscaper(options).escape(input, context);
}

describe('LinkDestinationEscaper', () => {
  it('keeps a URL without specials', () => {
    const input = 'https://x.cz/a_b*c~d?e=f&g=h#i[j]';
    expect(escape(input)).toBe(input);
  });

  it('writes an empty destination as `<>`', () => {
    expect(escape('')).toBe('<>');
  });

  it('escapes parentheses and angle brackets', () => {
    expect(escape('http://x/joe(average)<b>')).toBe('http://x/joe\\(average\\)\\<b\\>');
  });

  it.each([
    ['a b', 'a%20b'],
    ['a\tb\nc\r\nd', 'a%09b%0Ac%0D%0Ad'],
    ['a\u0000\u0001\u001f\u007fb', 'a%00%01%1F%7Fb'],
    ['a\u00a0\u2028\u3000b', 'a%C2%A0%E2%80%A8%E3%80%80b'],
  ])('percent-encodes whitespace and control characters: %j', (input, expected) => {
    expect(escape(input)).toBe(expected);
  });

  it('keeps other characters, which the renderer percent-encodes', () => {
    const input = 'é\u0080\u{1f600}%';
    expect(escape(input)).toBe(input);
  });

  it.each([
    ['a\\', 'a\\\\'],
    ['a\\(b', 'a\\\\\\(b'],
    ['a\\b', 'a\\b'],
    ['C:\\path\\to', 'C:\\path\\to'],
    ['a\\ b', 'a\\\\%20b'],
    ['a\\\u0001b', 'a\\\\%01b'],
    ['a\\\u00a0b', 'a\\\\%C2%A0b'],
  ])('escapes a backslash that would escape what follows it: %j', (input, expected) => {
    expect(escape(input)).toBe(expected);
  });

  it('escapes `&` of a character reference', () => {
    expect(escape('a&amp;b&AMP;c&#35;d&#X23;e&f')).toBe('a&amp;amp;b&amp;AMP;c&amp;#35;d&amp;#X23;e&f');
  });

  it('escapes pipes in a table with tables on', () => {
    expect(escape('a|b\\|c', { table: true }, { inTable: true })).toBe('a\\|b\\\\\\|c');
    expect(escape('a|b', { table: true })).toBe('a|b');
    expect(escape('a|b', {}, { inTable: true })).toBe('a|b');
  });
});
