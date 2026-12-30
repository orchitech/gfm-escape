// Smoke test of the packed package, see require.cjs.
import assert from 'node:assert';
import { createRequire } from 'node:module';
import GfmEscape from 'gfm-escape';

const require = createRequire(import.meta.url);
const GfmEscapeCjs = require('gfm-escape');
assert.notStrictEqual(GfmEscape, GfmEscapeCjs, 'import gives the ESM build');

const metadata = {};
const linkTitle = new GfmEscape({}, 'linkTitle');
assert.strictEqual(linkTitle.escape('say "hi"', {}, metadata), 'say "hi"');
assert.deepStrictEqual(metadata, { delimiter: '\'', startDelimiter: '\'', endDelimiter: '\'' });

for (const name of ['text', 'linkDestination', 'linkTitle', 'cmAutolink', 'codeSpan']) {
  const input = 'a`b *c* "d" (e) <f> g\\! www.example.org';
  const opts = { table: true, strikethrough: true, extAutolink: true };
  assert.strictEqual(
    new GfmEscape(opts, name).escape(input, { inTable: true }),
    new GfmEscapeCjs(opts, name).escape(input, { inTable: true }),
    `import and require escape ${name} the same`,
  );
}

console.log(`import on Node ${process.version}: OK`);
