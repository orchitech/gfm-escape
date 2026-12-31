import { describe, expect, it } from 'vitest';
import type { EscapeOptions } from '../tools/builds.ts';
import GfmEscape from './gfmEscape.ts';

describe('option names', () => {
  it.each(['tables', 'inTable', 'breakWww', 'constructor', '__proto__'])('refuses an unknown one: %s', (name) => {
    const options = JSON.parse(`{ "table": true, "${name}": true }`) as EscapeOptions;
    const create = () => new GfmEscape(options, GfmEscape.Syntax.codeSpan);
    expect(create).toThrow(TypeError);
    expect(create).toThrow(
      `Unknown option '${name}', expected one of: strikethrough, extAutolink, table, emphasisNonDelimiters, linkTitle.`,
    );
  });

  it('takes every option with every syntax', () => {
    const options: EscapeOptions = {
      strikethrough: true,
      extAutolink: true,
      table: true,
      emphasisNonDelimiters: true,
      linkTitle: true,
    };
    for (const syntax of ['text', 'linkDestination', 'linkTitle', 'cmAutolink', 'codeSpan']) {
      expect(new GfmEscape(options, syntax).opts).toEqual(options);
    }
  });

  it('takes no options', () => {
    expect(new GfmEscape().opts).toEqual({});
    expect(new GfmEscape(null).opts).toEqual({});
  });
});
