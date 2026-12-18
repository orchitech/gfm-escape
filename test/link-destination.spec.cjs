const GfmEscape = require('../dist/gfm-escape.cjs');
const describeEscapeBehavior = require('./behavior/describeEscapeBehavior.cjs');

const mdEscaper = new GfmEscape(null, GfmEscape.Syntax.linkDestination);

describeEscapeBehavior('link destination syntax', mdEscaper, [
  ['http://example.org/joe(average)', 'http://example.org/joe\\(average\\)'],
  ['joe average', 'joe%20average'],
  'http://orchi.tech/_noemphasis_ here',
  ['_foo&amp;bar_', '_foo&amp;amp;bar_'],
  ['<foo>', '\\<foo\\>'],
  ['', '<>'],
  ['http://x/a\\', 'http://x/a\\\\'],
  ['http://x/a\\(b', 'http://x/a\\\\\\(b'],
  ['http://x/a\\b', 'http://x/a\\b'],
  ['C:\\path\\to', 'C:\\path\\to'],
  ['a\\&amp;', 'a\\\\&amp;amp;'],
  ['a\u0001b', 'a%01b'],
  ['a\\ b', 'a\\\\%20b'],
  ['a\\\u0001b', 'a\\\\%01b'],
  ['a\\ b', 'a\\\\%C2%A0b'],
  ['a&#x0000041;', 'a&amp;#x0000041;'],
]);
