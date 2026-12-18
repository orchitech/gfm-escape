const GfmEscape = require('../dist/gfm-escape.cjs');
const describeEscapeBehavior = require('./behavior/describeEscapeBehavior.cjs');

const mdEscaper = new GfmEscape(null, GfmEscape.Syntax.cmAutolink);

describeEscapeBehavior('CM autolink syntax', mdEscaper, [
  'http://orchi.tech',
  'http://orchi.tech/too bad',
  'http://orchi.tech/too&lt;bad',
  'http://orchi.tech/too&gt;bad',
  'http://orchi.tech/too>bad',
  'http://orchi.tech/too<bad',
  ['http://orchi.tech/too\u0001bad', 'http://orchi.tech/too%01bad'],
  ['http://orchi.tech/too\u007fbad', 'http://orchi.tech/too%7Fbad'],
  'foo@example.org',
]);
