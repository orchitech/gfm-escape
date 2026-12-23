import { describe, expect, it } from 'vitest';
import { CmarkRender } from './behavior/CmarkRender.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';
import GfmEscape from './gfmEscape.ts';

const OPTIONS = { strikethrough: { optimizeForDoubleTilde: true }, extAutolink: true };
const mdEscaper = new GfmEscape(OPTIONS);

describeEscapeBehavior('text at the end of the input', mdEscaper, [
  ['Hello!', 'Hello\\!'],
  ['me@example.org!', 'me@example.org\\!'],
  ['www.example.org!', 'www.example.org!'],
  ['AT&', 'AT\\&'],
  ['x &amp', 'x \\&amp'],
  ['x &#38', 'x \\&#38'],
  ['Hello! R&D ', 'Hello! R&D '],
]);

// The input is a fragment: what the caller puts after the output must not
// make a construct with its end.
describe('text before other Markdown', () => {
  it.each([
    ['Hello!', '[x](u)', 'Hello!<a href="u">x</a>'],
    ['Hello!!', '[x](u)', 'Hello!!<a href="u">x</a>'],
    ['me@example.org!', '[x](u)', '<a href="mailto:me@example.org">me@example.org</a>!<a href="u">x</a>'],
    ['Hello!', '![x](u)', 'Hello!<img src="u" alt="x">'],
    ['AT&', 'amp;T', 'AT&amp;amp;T'],
    ['&', '#38;', '&amp;#38;'],
    ['x &a', 'mp;', 'x &amp;amp;'],
    ['x &#3', '8;', 'x &amp;#38;'],
    ['x &#x2', '6;', 'x &amp;#x26;'],
  ])('%j before %j', (input, after, expected) => {
    const { node } = new CmarkRender(mdEscaper.escape(input) + after, OPTIONS);
    expect(node.innerHTML).toBe(expected);
  });
});
