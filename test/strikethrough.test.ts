import GfmEscape from './gfmEscape.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';

const doubleTilde = new GfmEscape({
  strikethrough: { optimizeForDoubleTilde: true },
  extAutolink: true,
});
describeEscapeBehavior('strikethrough prevention (double tilde)', doubleTilde, [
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

const anyTilde = new GfmEscape({
  strikethrough: { optimizeForDoubleTilde: false },
  extAutolink: true,
});
describeEscapeBehavior('strikethrough prevention (no double tilde)', anyTilde, [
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

const noStrikethrough = new GfmEscape({ strikethrough: false, extAutolink: true });
describeEscapeBehavior('strikethrough prevention disabled', noStrikethrough, [
  ['a ~~b~~ c', 'a ~~b~~ c'],
  ['~~b~~', '~~b~~'],
]);
