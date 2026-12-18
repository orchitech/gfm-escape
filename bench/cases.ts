// Benchmark cases, in four groups:
//
// - typical:  what most users escape (DOM text nodes, paragraphs, plain-text
//             documents). A change must not make these slower.
// - syntaxes: the other syntaxes and contexts on typical inputs.
// - markup:   inputs dense with Markdown-significant characters (Markdown
//             source, program code). Less common, but escaping does most
//             of its work here.
// - crafted:  inputs shaped to make a regexp backtrack. Rare in real texts:
//             escaping time must stay linear on them, but they are not
//             a target for tuning. See also test/linear-time.spec.cjs.
//
// A case has a list of inputs, each escaped with escaper.escape(input, context)
// by one escaper built from opts and syntax (a GfmEscape.Syntax member name).

import type { EscapeOptions, GfmContext, SyntaxName } from '../tools/builds.ts';
import * as corpus from './corpus.ts';

export interface Case {
  group: string;
  name: string;
  description: string;
  inputs: readonly string[];
  opts: EscapeOptions;
  syntax: SyntaxName;
  context: GfmContext;
}

export const GFM: EscapeOptions = {
  strikethrough: { optimizeForDoubleTilde: true },
  extAutolink: true,
  table: true,
};
const N = 10000;

function text(group: string, name: string, description: string, inputs: readonly string[]): Case {
  return { group, name, description, inputs, opts: GFM, syntax: 'text', context: {} };
}

function syntax(name: SyntaxName, description: string, inputs: readonly string[]): Case {
  return { group: 'syntaxes', name, description, inputs, opts: GFM, syntax: name, context: {} };
}

export const cases: Case[] = [
  text('typical', 'nodes', 'text nodes of 1-8 words, as Turndown escapes them', corpus.nodes),
  { ...text('typical', 'nodes-cm', 'the same without GFM extensions', corpus.nodes), opts: {} },
  text('typical', 'paragraphs', 'paragraphs of 1-5 sentences', corpus.paragraphs),
  text('typical', 'document', 'the paragraphs as one plain-text document', [corpus.document]),

  { ...text('syntaxes', 'link-text', 'text nodes in link text', corpus.nodes), context: { inLink: true } },
  { ...text('syntaxes', 'table-cell', 'text nodes in a table cell', corpus.nodes), context: { inTable: true } },
  syntax('linkDestination', 'URLs as link destinations', corpus.urls),
  syntax('linkTitle', 'sentences as link titles', corpus.titles),
  syntax('codeSpan', 'short code fragments as code spans', corpus.codeSpans),
  syntax('cmAutolink', 'URLs as CommonMark autolinks', corpus.urls),

  text('markup', 'markdown', 'Markdown source escaped as text', [corpus.markdown]),
  text('markup', 'code', 'JavaScript, shell and Python code escaped as text', corpus.code),

  text('crafted', 'links', 'prose with a link in every sentence', ['See www.example.com/a_b or me@example.com. '.repeat(N / 40)]),
  text('crafted', 'www-domain', 'an invalid www domain', [`www.${'a.'.repeat(N / 2)}_`]),
  text('crafted', 'url-punct', 'a URL with a long punctuation run', [`http://x${'!'.repeat(N)}x`]),
  text('crafted', 'delim-row', 'a table delimiter row lookalike with long padding', [`|-:${' '.repeat(N)}x`]),
  text('crafted', 'www-repeat', '"_www.é" repeated, still quadratic in 0.2.x', ['_www.é'.repeat(N / 6)]),
  {
    group: 'crafted',
    name: 'code-span',
    description: 'long code span contents after a space',
    inputs: [` ${'a '.repeat(N / 2)}x`],
    opts: {},
    syntax: 'codeSpan',
    context: {},
  },
];
