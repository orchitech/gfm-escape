import { describe, expect, it } from 'vitest';
import GfmEscape from './gfmEscape.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';

const escapeOpts = {
  strikethrough: {
    optimizeForDoubleTilde: true,
  },
  extAutolink: true,
  table: true,
};

describeEscapeBehavior('table delimiter row', new GfmEscape(escapeOpts), [
  ['| --- | :---: | ', '\\| --- \\| :---: \\| '],
  ['---|---', '---\\|---'],
  [' ---:|:--- ', ' ---:\\|:--- '],
  ['|-|', '\\|-\\|'],
  [' |-| ', ' \\|-\\| '],
  ['|-', '\\|-'],
  ['-|', '-\\|'],
  ['- | -', '\\- \\| -'],
  ['- | - |', '\\- \\| - \\|'],
  ['-\t| -', '\\-\t\\| -'],
  [' - | -', ' \\- \\| -'],
  ['a | b\n- | -', 'a | b\n\\- \\| -'],
  ['a | b\n- | -  \nc', 'a | b\n\\- \\| -  <!-- spaces -->\nc'],
]);

// The context alone tells that the output goes to a table cell, the `table`
// option does not matter.
describe.each([true, false])('inTable context with table: %s', (table) => {
  const opts = { ...escapeOpts, table };
  const textEscaper = new GfmEscape(opts);
  const cmAutolinkEscaper = new GfmEscape(opts, GfmEscape.Syntax.cmAutolink);
  const linkDestinationEscaper = new GfmEscape(opts, GfmEscape.Syntax.linkDestination);
  const linkTitleEscaper = new GfmEscape(opts, GfmEscape.Syntax.linkTitle);
  const codeSpanEscaper = new GfmEscape(opts, GfmEscape.Syntax.codeSpan);

  describeEscapeBehavior('text syntax: pipe in inTable context', textEscaper, [
    [['foo|bar', { inTable: false }], 'foo|bar'],
    [['foo|bar', { inTable: true }], 'foo\\|bar'],
    [['|-|', { inTable: true }], '\\|-\\|'],
    [['https://orchi.tech/a|b*', { inTable: true }], 'https://orchi.tech/a\\|b&ast;'],
  ]);

  describeEscapeBehavior('text syntax: pipe in inTable and inLink contexts', textEscaper, [
    [['https://orchi.tech/a|b*', { inTable: true, inLink: true }], 'https://orchi.tech/a\\|b\\*'],
    [['foo|bar@example.com', { inTable: true, inLink: true }], 'foo\\|bar@example.com'],
    [['foo@foo|bar.example.com', { inTable: true, inLink: true }], 'foo@foo\\|bar.example.com'],
    [['http://www.example.com|foo', { inTable: true, inLink: true }], 'http://www.example.com\\|foo'],
    [['http://www.example.com/foo|bar', { inTable: true, inLink: true }], 'http://www.example.com/foo\\|bar'],
  ]);

  describeEscapeBehavior('CM autolink syntax: pipe in inTable context', cmAutolinkEscaper, [
    [['http://example.com|foo*', { inTable: false }], 'http://example.com|foo*'],
    [['http://example.com|foo*', { inTable: true }], 'http://example.com\\|foo*'],
    [['https://orchi.tech/a|b*', { inTable: true }], 'https://orchi.tech/a\\|b*'],
  ]);

  describeEscapeBehavior('Link destination syntax: pipe in inTable context', linkDestinationEscaper, [
    [['foo|bar', { inTable: false }], 'foo|bar'],
    [['foo|bar', { inTable: true }], 'foo\\|bar'],
    [['https://orchi.tech/a|b*', { inTable: true }], 'https://orchi.tech/a\\|b*'],
  ]);

  describeEscapeBehavior('Link title syntax: pipe in inTable context', linkTitleEscaper, [
    [['foo|bar', { inTable: false }], 'foo|bar'],
    [['foo|bar', { inTable: true }], 'foo\\|bar'],
  ]);

  describeEscapeBehavior('Code span syntax: pipe in inTable context', codeSpanEscaper, [
    [['foo|bar', { inTable: false }], 'foo|bar'],
    [['foo|bar', { inTable: true }], 'foo\\|bar'],
  ]);
});

describe('table: false', () => {
  it('leaves a table delimiter row outside a table as it is', () => {
    expect(new GfmEscape({ table: false }).escape('a | b\n:-|-')).toBe('a | b\n:-|-');
  });
});
