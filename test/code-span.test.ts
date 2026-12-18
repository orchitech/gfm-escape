import { describe, expect, it } from 'vitest';
import type { EscapeMetadata } from '../tools/builds.ts';
import GfmEscape from './gfmEscape.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';

const mdEscaper = new GfmEscape({
  table: true,
  strikethrough: true,
}, GfmEscape.Syntax.codeSpan);

describe('code span syntax', () => {
  it('returns one backtick if there is no backtick', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('some thing', {}, metadata)).toBe('some thing');
    expect(metadata.extraBacktickString).toBe('');
    expect(metadata.extraSpace).toBe('');
  });
  it('returns one more backtick than the longest backtick run in text', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('``some `thing', {}, metadata)).toBe('`` ``some `thing ``');
    expect(metadata.extraBacktickString).toBe('``');
    expect(metadata.extraSpace).toBe(' ');
    expect(mdEscaper.escape('some `thing``', {}, metadata)).toBe('`` some `thing`` ``');
    expect(metadata.extraBacktickString).toBe('``');
    expect(metadata.extraSpace).toBe(' ');
  });
  it('adds spaces if there is space at start and end', () => {
    expect(mdEscaper.escape(' x ')).toBe('  x  ');
  });
  it('writes line endings as spaces', () => {
    expect(mdEscaper.escape('a\r\nb\rc\nd')).toBe('a b c d');
  });
  it('adds spaces if there is a line ending at start and end', () => {
    expect(mdEscaper.escape(' a\nb ')).toBe('  a b  ');
    expect(mdEscaper.escape('\na\r\nb\r')).toBe('  a b  ');
  });
  it('adds spaces if there is space at start and end and U+2028 inside', () => {
    expect(mdEscaper.escape(' a\u2028b\u2028c ')).toBe('  a\u2028b\u2028c  ');
  });
  it('does not add space if there is space only at start', () => {
    expect(mdEscaper.escape('\nx')).toBe(' x');
  });
  it('does not add space if there is space only at end', () => {
    expect(mdEscaper.escape('x\r\n')).toBe('x ');
  });
  it('does not add space when there are only spaces', () => {
    expect(mdEscaper.escape('\n \r\n \r ')).toBe('      ');
  });
  it('does not escape pipes outside table', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('*_x_*|`~~a~~', {}, metadata)).toBe('`*_x_*|`~~a~~`');
  });
  it('escapes pipes in table', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('*_x_*|~~a~~', { inTable: true }, metadata)).toBe('*_x_*\\|~~a~~');
  });
  it('escapes pipe in table when at start', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('|', { inTable: true }, metadata)).toBe('\\|');
  });
});

describeEscapeBehavior('code span syntax backtranslation', mdEscaper, [
  'some thing',
  '``some `thing',
  'some `thing``',
  '`',
  ' x ',
  '\nx',
  'x\r\n',
  '   ',
  '*_x_*|`~~a~~',
  ' a\nb ',
  '\na\r\nb ',
  ' a\rb\rc ',
  ' a\u2028b\u2028c ',
  ['a\n* b', 'a * b'],
  ['a\n> b', 'a > b'],
  ['a\n<div>', 'a <div>'],
  ['a\n~~~', 'a ~~~'],
  ['a\n```b', '```a ```b```'],
  ['a\n\nb', 'a  b'],
  ['a\n    b', 'a     b'],
  [' a\n', '  a  '],
]);
