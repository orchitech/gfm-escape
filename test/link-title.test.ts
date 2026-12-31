import { describe, expect, it } from 'vitest';
import type { EscapeMetadata } from '../tools/builds.ts';
import GfmEscape from './gfmEscape.ts';
import { CmarkRender } from './behavior/CmarkRender.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';

const mdEscaper = new GfmEscape({}, GfmEscape.Syntax.linkTitle);

describe('link title syntax', () => {
  it('picks default delimiter', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('foo', {}, metadata)).toBe('foo');
    expect(metadata.delimiter).toBe('"');
    expect(metadata.startDelimiter).toBe('"');
    expect(metadata.endDelimiter).toBe('"');
  });
  it('picks unused second delimiter if first is used', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('foo"bar', {}, metadata)).toBe('foo"bar');
    expect(metadata.delimiter).toBe('\'');
    expect(metadata.startDelimiter).toBe('\'');
    expect(metadata.endDelimiter).toBe('\'');
  });
  it('picks unused third delimiter if first and second are used', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('foo\'"\'bar', {}, metadata)).toBe('foo\'"\'bar');
    expect(metadata.delimiter).toBe('()');
    expect(metadata.startDelimiter).toBe('(');
    expect(metadata.endDelimiter).toBe(')');
  });
  it('picks the firt delimiter when all are equally used', () => {
    const metadata: EscapeMetadata = {};
    expect(mdEscaper.escape('("\'foo\'")', {}, metadata)).toBe('(\\"\'foo\'\\")');
    expect(metadata.delimiter).toBe('"');
  });
  it('favorites delimiter with forced escaping', () => {
    const metadata: EscapeMetadata = {};
    const escaper = new GfmEscape({
      linkTitle: {
        alwaysEscapeDelimiters: ['()'],
      },
    }, GfmEscape.Syntax.linkTitle);
    expect(escaper.escape('("\'foo\'")', {}, metadata)).toBe('\\("\'foo\'"\\)');
    expect(metadata.delimiter).toBe('()');
  });
  it('encodes all line endings', () => {
    expect(mdEscaper.escape('a\r\nb\rc\n')).toBe('a&#13;&#10;b&#13;c&#10;');
  });
  it('escapes with linkTitle: false as with the defaults', () => {
    const metadata: EscapeMetadata = {};
    const escaper = new GfmEscape({ linkTitle: false }, GfmEscape.Syntax.linkTitle);
    expect(escaper.escape('a "b" \\', {}, metadata)).toBe('a "b" &#92;');
    expect(metadata.delimiter).toBe('\'');
  });
  it('escapes with linkTitle: null as with the defaults', () => {
    const metadata: EscapeMetadata = {};
    const linkTitle = null as unknown as undefined;
    const escaper = new GfmEscape({ linkTitle }, GfmEscape.Syntax.linkTitle);
    expect(escaper.escape('a "b" \\', {}, metadata)).toBe('a "b" &#92;');
    expect(metadata.delimiter).toBe('\'');
  });
});

describe('link title ending with a backslash, with its delimiter later in the paragraph (B27)', () => {
  describe.each(['"', '\'', '()'])('in %s', (delimiters) => {
    const escaper = new GfmEscape({ linkTitle: { delimiters } }, GfmEscape.Syntax.linkTitle);
    it.each(['\\', 'a\\', 'a\\\\', 'a"\')\\'])('stays a title: %j', (title) => {
      const metadata: EscapeMetadata = {};
      const content = escaper.escape(title, {}, metadata);
      const { startDelimiter = '', endDelimiter = '' } = metadata;
      const md = `[a](/x ${startDelimiter}${content}${endDelimiter}) "b" 'c' (d) [e](/y "f")`;
      const links = new CmarkRender(md, {}).select('.//a');
      expect(links.map((link) => link.getAttribute('title'))).toEqual([title, 'f']);
    });
  });
});

describeEscapeBehavior('link title syntax backtranslation', mdEscaper, [
  'foo',
  'foo"bar',
  'foo\'"\'bar',
  '("\'foo\'")',
  ['*_[x]_*`&amp;', '*_[x]_*`&amp;amp;'],
  ['average link title', 'average link title'],
  ['a <b> c', 'a <b> c'],
  ['tab\tand\nnewline', 'tab\tand&#10;newline'],
  ['a\n> b', 'a&#10;> b'],
  ['a\n```', 'a&#10;```'],
  ['a\n<div>', 'a&#10;<div>'],
  ['a\n<!-- b', 'a&#10;<!-- b'],
  ['a\n\nb', 'a&#10;&#10;b'],
  ['a\n    b', 'a&#10;    b'],
  ['a\n# b', 'a&#10;\\# b'],
  ['cool "link \'title\'"', 'cool "link \'title\'"'],
  ['&amp; is &lt;', '&amp;amp; is &amp;lt;'],
  ['a\\', 'a&#92;'],
  ['a\\(b', 'a\\\\(b'],
  ['a\\"b', 'a\\\\"b'],
  ['a\\b', 'a\\b'],
  ['a\\&amp;', 'a\\\\&amp;amp;'],
]);
