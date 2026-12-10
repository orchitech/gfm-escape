const GfmEscape = require('../dist/gfm-escape.cjs');

const { Syntax } = GfmEscape;

describe('syntax given by name', () => {
  ['text', 'linkDestination', 'linkTitle', 'cmAutolink', 'codeSpan'].forEach((name) => {
    it(`resolves '${name}' to Syntax.${name}`, () => {
      expect(new GfmEscape({}, name).syntax).toBe(Syntax[name]);
    });
    it(`escapes with '${name}' like with Syntax.${name}`, () => {
      const input = 'a`b *c* "d" (e) <f> g\\!';
      const byName = new GfmEscape({}, name).escape(input, {}, {});
      const byObject = new GfmEscape({}, Syntax[name]).escape(input, {}, {});
      expect(byName).toBe(byObject);
    });
  });

  ['nope', 'CodeSpan', 'name', 'prototype', 'constructor', '__proto__'].forEach((name) => {
    it(`rejects '${name}'`, () => {
      expect(() => new GfmEscape({}, name)).toThrowError(TypeError, /^Unknown syntax '.*', expected one of: text, linkDestination, linkTitle, cmAutolink, codeSpan\.$/);
    });
  });
});
