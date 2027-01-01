import GfmEscape from './gfmEscape.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';

const mdEscaper = new GfmEscape({
  strikethrough: { optimizeForDoubleTilde: true },
  extAutolink: true,
});

describeEscapeBehavior('text syntax (ext autolinks on)', mdEscaper, [
  ['- - - \naaa', '\\- - - \naaa'],
  ['a_b', 'a_b'],
  ['And&amp;&&frac12;&12frac;', 'And\\&amp;&\\&frac12;&12frac;'],
  ['1. a\n2.b\n3.\n_4. end', '1\\. a\n2.b\n3\\.\n\\_4. end'],
  ['1) a\n2)b\n3)\n_4) end', '1\\) a\n2)b\n3\\)\n\\_4) end'],
  ['\\. \\\\ \\\\$ \\\n\\a', '\\\\. \\\\\\ \\\\\\\\$ \\\\\n\\a'],
  ['line  \nbreak', 'line  <!-- spaces -->\nbreak'],
  ['---  \nbreak', '\\---  <!-- spaces -->\nbreak'],
  ['* * *   \nbreak', '\\* * *   <!-- spaces -->\nbreak'],
  ['___  \nbreak', '\\___  <!-- spaces -->\nbreak'],
  ['===  \nbreak', '\\===  <!-- spaces -->\nbreak'],
  ['line\n---  \nbreak', 'line\n\\---  <!-- spaces -->\nbreak'],
  ['line\n===  \nbreak', 'line\n\\===  <!-- spaces -->\nbreak'],
  ['line\n--', 'line\n\\--'],
  ['line\n-- \nsignature', 'line\n\\-- \nsignature'],
  ['line\n-- text', 'line\n-- text'],
  ['&#1234567; &#x000041;', '\\&#1234567; \\&#x000041;'],
  ['&#12345678; &#x0000041;', '\\&#12345678; \\&#x0000041;'],
  ['&#123456789; &#x000000041;', '&#123456789; &#x000000041;'],
]);

describeEscapeBehavior('text not at the start of a line', mdEscaper, [
  [['# a\n# b', { atLineStart: false }], '# a\n\\# b'],
  [['# a\n# b', { atLineStart: true }], '\\# a\n\\# b'],
  [['- a', { atLineStart: false }], '- a'],
]);
