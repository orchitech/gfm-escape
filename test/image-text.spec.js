const GfmEscape = require('../dist/gfm-escape.cjs');
const describeEscapeBehavior = require('./behavior/describeEscapeBehavior');

const mdEscaper = new GfmEscape({ strikethrough: true });

describeEscapeBehavior('image text syntax', mdEscaper, [
  [['[Image]', { inImage: true }], '\\[Image\\]'],
  [['Pikachu(Electric) [1]', { inImage: true }], 'Pikachu(Electric) \\[1\\]'],
  [['*a* _b_ `c` ~~d~~', { inImage: true }], '\\*a\\* \\_b\\_ \\`c\\` \\~\\~d\\~\\~'],
]);
