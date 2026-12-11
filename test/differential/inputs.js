// Groups of generated inputs for the differential test. An input joins 1-14
// strings significant in the syntax, picked by fast-check from a fixed seed,
// and gets the minimum whitespace treatment the README asks for: correct
// escaping is only promised for such inputs.

const fc = require('fast-check');

const GFM = { strikethrough: { optimizeForDoubleTilde: true }, extAutolink: true, table: true };
const AUTOLINK = { extAutolink: true };

const COMMON = [
  'a', 'b', 'é', '1', ' ', '\n', 'a'.repeat(20),
  '*', '_', '`', '~', '[', ']', '(', ')', '<', '>', '\\', '&', '"', "'", '|', ':', '.',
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

const normalize = (s) => s.replace(/^[ \t\r\n]+|[ \t]+$/gm, '');

function group(name, syntax, opts, context, strings, prefixes = ['']) {
  return {
    name, syntax, opts, context, strings, prefixes,
  };
}

const groups = [
  group('text', 'text', {}, {}, TEXT),
  group('text autolink', 'text', AUTOLINK, {}, TEXT),
  group('text gfm', 'text', GFM, {}, TEXT),
  group('text gfm inLink', 'text', GFM, { inLink: true }, TEXT),
  group('text gfm inImage', 'text', GFM, { inImage: true }, TEXT),
  group('text autolink inImage', 'text', AUTOLINK, { inImage: true }, TEXT),
  group('text gfm inTable', 'text', GFM, { inTable: true }, TEXT),
  group('linkDestination', 'linkDestination', GFM, {}, URL),
  group('cmAutolink', 'cmAutolink', GFM, {}, URL, SCHEMES),
  group('linkTitle', 'linkTitle', GFM, {}, TITLE),
  group('codeSpan', 'codeSpan', GFM, {}, CODE),
  group('codeSpan inTable', 'codeSpan', GFM, { inTable: true }, CODE),
];

/**
 * Distinct non-empty inputs of a group.
 * @param {Object} g the group
 * @param {number} runs how many inputs to generate before removing duplicates
 * @param {number} seed fast-check seed, the same seed gives the same inputs
 */
function generate(g, runs, seed) {
  const arbitrary = fc.tuple(
    fc.constantFrom(...g.prefixes),
    fc.array(fc.constantFrom(...g.strings), { minLength: 1, maxLength: 14 }),
  ).map(([prefix, strings]) => normalize(prefix + strings.join('')));
  const inputs = fc.sample(arbitrary, { numRuns: runs, seed });
  return [...new Set(inputs)].filter((s) => s.length > 0);
}

module.exports = { groups, generate };
