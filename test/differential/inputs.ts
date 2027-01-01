// Groups of generated inputs for the differential test. An input joins 1-14
// strings significant in the syntax, picked by fast-check from a fixed seed,
// and gets the minimum whitespace treatment the README asks for: correct
// escaping is only promised for such inputs.

import * as fc from 'fast-check';
import type { EscapeOptions, GfmContext, SyntaxName } from '../../tools/builds.ts';

/** An escape() call: escape input in context with a predefined syntax and options. */
export interface EscapeCall {
  syntax: SyntaxName;
  opts: EscapeOptions;
  context: GfmContext;
  input: string;
}

const GFM: EscapeOptions = {
  strikethrough: { optimizeForDoubleTilde: true },
  extAutolink: true,
  table: true,
};
const AUTOLINK: EscapeOptions = { extAutolink: true };

const COMMON = [
  'a', 'b', 'é', '1', ' ', '\n', 'a'.repeat(20),
  '*', '_', '`', '~', '[', ']', '(', ')', '<', '>', '\\', '&', '"', '\'', '|', ':', '.',
];

const TEXT = COMMON.concat([
  '**', '__', '``', '~~', '!', '#', '-', '+', '=', ',', ';', '/', '@', '%', '\t',
  '1.', '1)', '---', '```', '&amp;', '&#35;', '&#x23;', '<!-- -->', '<b>',
  'x.cz', 'www.', 'http://', 'https://x.cz/', 'ftp://', 'mailto:', 'a@x.cz',
]);

const URL = COMMON.concat([
  'http://', 'https://', 'mailto:', 'x.cz', '/', '?', '=', '#', '%', '%20', '\t',
  '\u0001', '\u007f', ' ', '&amp;', '&#35;',
]);

const TITLE = COMMON.concat(['&amp;', '&#35;', '\t', '*a*']);

const CODE = ['a', ' ', '  ', '\n', '`', '``', '```', '\\', '*', '_', '<', '&', '|', 'é'];

// A CommonMark autolink needs a scheme, which the escaper cannot add
const SCHEMES = ['http://', 'https://', 'mailto:', 'ftp://', 'x-y:'];

// The README's minimum whitespace treatment. Generated inputs are short.
// eslint-disable-next-line regexp/no-super-linear-move
const normalize = (s: string): string => s.replace(/^[ \t\r\n]+|[ \t]+$/gm, '');

/**
 * A group of inputs: each joins strings, after one of the prefixes, and is
 * escaped with the syntax, options and context of the group.
 */
export interface Group {
  name: string;
  call: Omit<EscapeCall, 'input'>;
  strings: readonly string[];
  prefixes: readonly string[];
}

const group = (name: string, call: Omit<EscapeCall, 'input'>, strings: readonly string[]): Group => ({
  name,
  call,
  strings,
  prefixes: [''],
});

export const groups: Group[] = [
  group('text', { syntax: 'text', opts: {}, context: {} }, TEXT),
  group('text autolink', { syntax: 'text', opts: AUTOLINK, context: {} }, TEXT),
  group('text gfm', { syntax: 'text', opts: GFM, context: {} }, TEXT),
  group('text gfm inLink', { syntax: 'text', opts: GFM, context: { inLink: true } }, TEXT),
  group('text gfm inImage', { syntax: 'text', opts: GFM, context: { inImage: true } }, TEXT),
  group('text autolink inImage', { syntax: 'text', opts: AUTOLINK, context: { inImage: true } }, TEXT),
  group('text gfm inTable', { syntax: 'text', opts: GFM, context: { inTable: true } }, TEXT),
  group('linkDestination', { syntax: 'linkDestination', opts: GFM, context: {} }, URL),
  { ...group('cmAutolink', { syntax: 'cmAutolink', opts: GFM, context: {} }, URL), prefixes: SCHEMES },
  group('linkTitle', { syntax: 'linkTitle', opts: GFM, context: {} }, TITLE),
  group('codeSpan', { syntax: 'codeSpan', opts: GFM, context: {} }, CODE),
  group('codeSpan inTable', { syntax: 'codeSpan', opts: GFM, context: { inTable: true } }, CODE),
];

/**
 * Distinct non-empty inputs of a group.
 * @param g the group
 * @param runs how many inputs to generate before removing duplicates
 * @param seed fast-check seed, the same seed gives the same inputs
 */
export async function generate(g: Group, runs: number, seed: number): Promise<string[]> {
  const arbitrary = fc.tuple(
    fc.constantFrom(...g.prefixes),
    fc.array(fc.constantFrom(...g.strings), { minLength: 1, maxLength: 14 }),
  ).map(([prefix, strings]) => normalize(prefix + strings.join('')));
  const inputs = await fc.sample(arbitrary, { numRuns: runs, seed });
  return [...new Set(inputs)].filter((s) => s.length > 0);
}
