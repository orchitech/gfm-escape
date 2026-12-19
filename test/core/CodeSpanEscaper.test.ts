import { describe, expect, it } from 'vitest';
import {
  CodeSpanEscaper,
  type CodeSpan,
  type CodeSpanOptions,
  type EscapeContext,
} from '../../src/core/index.ts';

function escape(input: string, options: CodeSpanOptions = {}, context: EscapeContext = {}) {
  return new CodeSpanEscaper(options).escape(input, context);
}

function write({ fence, padding, content }: CodeSpan): string {
  return `${fence}${padding}${content}${padding}${fence}`;
}

describe('CodeSpanEscaper', () => {
  it('keeps the content and uses one backtick when it has none', () => {
    expect(escape('a *b* [c](d) \\')).toEqual({ fence: '`', padding: '', content: 'a *b* [c](d) \\' });
  });

  it.each([
    ['a`b', '``a`b``'],
    ['``some `thing', '``` ``some `thing ```'],
    ['a```b`c', '````a```b`c````'],
  ])('uses one backtick more than the longest run: %j', (input, expected) => {
    expect(write(escape(input))).toBe(expected);
  });

  it.each([
    ['`a', '`` `a ``'],
    ['a`', '`` a` ``'],
    ['`', '`` ` ``'],
    [' a ', '`  a  `'],
    [' a', '` a`'],
    ['a ', '`a `'],
    ['   ', '`   `'],
  ])('adds a space inside the fences only where the content needs it: %j', (input, expected) => {
    expect(write(escape(input))).toBe(expected);
  });

  it('writes line endings as spaces before it decides about the space', () => {
    expect(escape('a\r\nb\rc\nd').content).toBe('a b c d');
    expect(write(escape('\na\r\nb\r'))).toBe('`  a b  `');
    expect(write(escape('\nx'))).toBe('` x`');
  });

  it('keeps U+2028, which is no line ending in CommonMark', () => {
    expect(escape('a\u2028b').content).toBe('a\u2028b');
  });

  it('escapes pipes only in a table cell with tables on', () => {
    expect(escape('a|b', { table: true }, { inTable: true }).content).toBe('a\\|b');
    expect(escape('a\\|b', { table: true }, { inTable: true }).content).toBe('a\\\\|b');
    expect(escape('a|b', { table: true }).content).toBe('a|b');
    expect(escape('a|b', {}, { inTable: true }).content).toBe('a|b');
  });

  it('decides the space before it escapes pipes', () => {
    expect(write(escape('|`', { table: true }, { inTable: true }))).toBe('`` \\|` ``');
  });

  it('gives an empty content for an empty input', () => {
    expect(escape('')).toEqual({ fence: '`', padding: '', content: '' });
  });
});
