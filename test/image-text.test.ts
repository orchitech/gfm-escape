import { describe, expect, it } from 'vitest';
import GfmEscape from './gfmEscape.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';

const mdEscaper = new GfmEscape({ strikethrough: true });

describeEscapeBehavior('image text syntax', mdEscaper, [
  [['[Image]', { inImage: true }], '\\[Image\\]'],
  [['Pikachu(Electric) [1]', { inImage: true }], 'Pikachu(Electric) \\[1\\]'],
  [['*a* _b_ `c` ~~d~~', { inImage: true }], '\\*a\\* \\_b\\_ \\`c\\` \\~\\~d\\~\\~'],
]);

// cmark-gfm does not autolink in image texts, so ext autolinks are escaped as text
describeEscapeBehavior('image text syntax with ext autolinks', new GfmEscape({ extAutolink: true }), [
  [['see https://orchi.tech.', { inImage: true }], 'see https://orchi.tech.'],
  [['https://orchi.tech/*x*', { inImage: true }], 'https://orchi.tech/\\*x\\*'],
  [['www.orchi.tech/a_b_', { inImage: true }], 'www.orchi.tech/a_b\\_'],
  [['me_too@orchi.tech_', { inImage: true }], 'me_too@orchi.tech\\_'],
]);

describe('image text syntax with extAutolink.inImage', () => {
  // For renderers that do autolink in image texts.
  const inImageEscaper = new GfmEscape({ extAutolink: { inImage: true } });
  [
    'see https://orchi.tech.',
    'https://orchi.tech/*x*',
    'www.orchi.tech/a_b_',
    'me_too@orchi.tech_',
  ].forEach((input) => {
    it(`escapes '${input}' like text outside images`, () => {
      expect(inImageEscaper.escape(input, { inImage: true })).toBe(inImageEscaper.escape(input));
    });
  });
});
