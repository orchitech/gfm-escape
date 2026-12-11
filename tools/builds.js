/* eslint-disable global-require, import/no-dynamic-require */
// Shared by the benchmark and the differential test: loading the builds they
// compare and parsing their command-line options.

const path = require('path');

// The release to compare with, a dev dependency aliasing the gfm-escape package
const BASELINE = 'gfm-escape-baseline';
const LOCAL_BUILD = path.resolve(__dirname, '../dist/gfm-escape.cjs.js');

// --name=value or --name, all values are collected in arrays
function parseArgs(argv) {
  const result = {};
  argv.forEach((arg) => {
    const match = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (!match) throw new Error(`Unknown argument: ${arg}`);
    const value = match[2] === undefined ? true : match[2];
    result[match[1]] = (result[match[1]] || []).concat([value]);
  });
  return result;
}

function last(values) {
  return values && values[values.length - 1];
}

function unionReplacerVersion(file) {
  try {
    const pkg = require.resolve('union-replacer/package.json', { paths: [path.dirname(file)] });
    return `union-replacer@${require(pkg).version}`;
  } catch (e) {
    return 'union-replacer not found';
  }
}

/**
 * Load a build. A build resolves union-replacer from its own location, so
 * builds inside this checkout share its version: the label shows which one.
 * @param {string} name name to show in results
 * @param {string} modulePath a package name, a package directory or a file
 * @param {string} [description] shown instead of the package name and version
 * @returns {{name: string, label: string, GfmEscape: Function}}
 */
function loadBuild(name, modulePath, description) {
  const GfmEscape = require(modulePath);
  const file = require.resolve(modulePath);
  let label = description;
  if (!label) {
    try {
      const pkg = require(path.join(modulePath, 'package.json'));
      label = `${pkg.name}@${pkg.version}`;
    } catch (e) {
      label = 'build';
    }
  }
  return {
    name,
    label: `${label}, ${unionReplacerVersion(file)} (${path.relative(process.cwd(), file)})`,
    GfmEscape,
  };
}

module.exports = {
  BASELINE,
  LOCAL_BUILD,
  parseArgs,
  last,
  loadBuild,
};
