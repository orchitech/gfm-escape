import { describe, expect, it } from 'vitest';
import type { SyntaxName } from '../tools/builds.ts';
import GfmEscape from './gfmEscape.ts';

const { Syntax } = GfmEscape;

describe('syntax given by name', () => {
  const names: SyntaxName[] = ['text', 'linkDestination', 'linkTitle', 'cmAutolink', 'codeSpan'];
  for (const name of names) {
    it(`resolves '${name}' to Syntax.${name}`, () => {
      expect(new GfmEscape({}, name).syntax).toBe(Syntax[name]);
    });
    it(`escapes with '${name}' like with Syntax.${name}`, () => {
      const input = 'a`b *c* "d" (e) <f> g\\!';
      const byName = new GfmEscape({}, name).escape(input, {}, {});
      const byObject = new GfmEscape({}, Syntax[name]).escape(input, {}, {});
      expect(byName).toBe(byObject);
    });
  }

  for (const name of ['nope', 'CodeSpan', 'name', 'prototype', 'constructor', '__proto__']) {
    it(`rejects '${name}'`, () => {
      const create = () => new GfmEscape({}, name);
      expect(create).toThrow(TypeError);
      expect(create).toThrow(/^Unknown syntax '.*', expected one of: text, linkDestination, linkTitle, cmAutolink, codeSpan\.$/);
    });
  }
});
