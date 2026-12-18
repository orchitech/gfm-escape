const GfmEscape = require('../dist/gfm-escape.cjs');
const describeEscapeBehavior = require('./behavior/describeEscapeBehavior.cjs');

const escapeOpts = {
  strikethrough: {
    optimizeForDoubleTilde: true,
  },
  extAutolink: true,
};

describeEscapeBehavior('strikethrough prevention (double tilde)', new GfmEscape(escapeOpts), [
  ['x~y', 'x~y'],
  ['x~~y', 'x\\~~y'],
  ['x~~~y', 'x~~~y'],
  ['~y', '\\~y'],
  ['~~y', '\\~~y'],
  ['~~~y', '\\~\\~~y'],
  ['~~~~y', '\\~~~~y'],
  ['x~', 'x\\~'],
  ['x~~', 'x~\\~'],
  ['x~~~', 'x\\~~\\~'],
  ['x~~~~', 'x~~~\\~'],
  ['~', '\\~'],
  ['~~', '\\~\\~'],
  ['~~~', '\\~~\\~'],
  ['~~~~', '\\~\\~~\\~'],
  ['~~~~~', '\\~~~~\\~'],
]);

escapeOpts.strikethrough.optimizeForDoubleTilde = false;
describeEscapeBehavior('strikethrough prevention (no double tilde)', new GfmEscape(escapeOpts), [
  ['x~y', 'x\\~y'],
  ['x~~y', 'x\\~\\~y'],
  ['x~~~y', 'x\\~\\~\\~y'],
  ['~y', '\\~y'],
  ['~~y', '\\~\\~y'],
  ['~~~y', '\\~\\~\\~y'],
  ['~~~~y', '\\~\\~\\~\\~y'],
  ['x~', 'x\\~'],
  ['x~~', 'x\\~\\~'],
  ['x~~~', 'x\\~\\~\\~'],
  ['x~~~~', 'x\\~\\~\\~\\~'],
  ['~', '\\~'],
  ['~~', '\\~\\~'],
  ['~~~', '\\~\\~\\~'],
  ['~~~~', '\\~\\~\\~\\~'],
  ['~~~~~', '\\~\\~\\~\\~\\~'],
]);

escapeOpts.strikethrough = false;
describeEscapeBehavior('strikethrough prevention disabled', new GfmEscape(escapeOpts), [
  ['a ~~b~~ c', 'a ~~b~~ c'],
  ['~~b~~', '~~b~~'],
]);
