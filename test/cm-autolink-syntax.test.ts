import { describe, expect, it } from 'vitest';
import GfmEscape from './gfmEscape.ts';

const { cmAutolink } = GfmEscape.Syntax;

describe('unaltered CM autolink', () => {
  [
    'http://www.orchi.tech',
    'http://www.orchi.tech/foo/',
    'http://www.orchi.tech/foo&bar=1',
  ].forEach((str) => {
    it(`is possible to put '${str}' to autolink unaltered`, () => {
      expect(cmAutolink.isEncodable(str)).toBeTruthy();
      expect(cmAutolink.wouldBeUnaltered(str)).toBeTruthy();
    });
  });

  [
    'www.orchi.tech',
    'http:/orchi.tech',
    'xttp://orchi.tech',
    '://orchi.tech',
    'mailto:dont-call-me-mailto@example.org',
    // `<?` and `<!` at the start of a line start an HTML block
    '?joe@example.org',
    '!joe@example.org',
  ].forEach((str) => {
    it(`is not possible to make autolink from '${str}'`, () => {
      expect(cmAutolink.isEncodable(str)).toBeFalsy();
    });
  });

  [
    'HTTP://orchi.tech',
    'HtTpS://orchi.tech',
    'FTP://kernel.org',
    'joe.average@example.org',
    'joe@example',
  ].forEach((str) => {
    it(`is possible to make autolink from '${str}'`, () => {
      expect(cmAutolink.isEncodable(str)).toBeTruthy();
    });
  });

  [
    'http://www.orchi.tech/foo bar/',
    'http://www.orchi.tech/foo&amp;bar/',
    'http://www.orchi.tech/foo&frac12;bar/',
    'http://www.orchi.tech/foo<bar/',
    'http://www.orchi.tech/foo\u0001bar/',
    'http://www.orchi.tech/foo\u001fbar/',
    'http://www.orchi.tech/foo\u007fbar/',
  ].forEach((str) => {
    it(`is likely not possible to put '${str}' to autolink unaltered`, () => {
      expect(cmAutolink.wouldBeUnaltered(str)).toBeFalsy();
    });
  });
});
