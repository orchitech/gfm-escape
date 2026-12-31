// Smoke test of the packed package, installed as a dependency: CI runs it on
// the oldest and the newest Node the package supports. JavaScript, because
// Node 18 runs no TypeScript.
'use strict';
const assert = require('node:assert');
const GfmEscape = require('gfm-escape');

assert.strictEqual(typeof GfmEscape, 'function', 'require() gives the class itself');
assert.strictEqual(new GfmEscape().escape('*a* <b>'), '\\*a\\* \\<b\\>');
assert.strictEqual(new GfmEscape({ extAutolink: true }).escape('see www.example.org.'), 'see www.example.org.');

const metadata = {};
const codeSpan = new GfmEscape({ table: true }, GfmEscape.Syntax.codeSpan);
assert.strictEqual(codeSpan.escape('a|`b', { inTable: true }, metadata), '`a\\|`b`');
assert.deepStrictEqual(metadata, { extraBacktickString: '`', extraSpace: '' });

assert.strictEqual(GfmEscape.Syntax.cmAutolink.isEncodable('https://example.org'), true);
assert.throws(() => new GfmEscape({}, 'nope'), TypeError);

// createEscaper() is a member of the class, so it can be destructured
const { createEscaper } = require('gfm-escape');
const { link, codeSpan: code } = createEscaper();
assert.strictEqual(link({ text: '[a]', href: '/x y', title: 'b' }), '[\\[a\\]](/x%20y "b")');
assert.strictEqual(code('a|b', { inTable: true }), '`a\\|b`');
assert.throws(() => createEscaper({ tables: true }), TypeError);

console.log(`require() on Node ${process.version}: OK`);
