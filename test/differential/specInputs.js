// Collect the escape() calls the spec suite makes: run it in this process with
// the local build replaced by a subclass that records each call.

const path = require('path');
const Jasmine = require('jasmine');
const { LOCAL_BUILD } = require('../../tools/builds');

// Longer inputs come from the linear-time specs, they only take time here
const MAX_LENGTH = 1000;

/**
 * Distinct escape() calls of the spec suite with a predefined syntax.
 * @returns {Promise<Object[]>} { syntax, opts, context, input }
 */
async function specInputs() {
  // eslint-disable-next-line global-require, import/no-dynamic-require
  const GfmEscape = require(LOCAL_BUILD);
  const syntaxNames = new Map(Object.keys(GfmEscape.Syntax)
    .filter((name) => GfmEscape.Syntax[name] instanceof GfmEscape.Syntax)
    .map((name) => [GfmEscape.Syntax[name], name]));
  const calls = new Map();

  class RecordingGfmEscape extends GfmEscape {
    constructor(opts, ...rest) {
      super(opts, ...rest);
      this.recordedOpts = JSON.parse(JSON.stringify(opts || {}));
    }

    escape(input, gfmContext = {}, metadata = {}) {
      const syntax = syntaxNames.get(this.syntax);
      if (syntax && typeof input === 'string' && input.length <= MAX_LENGTH) {
        const call = {
          syntax, opts: this.recordedOpts, context: { ...gfmContext }, input,
        };
        calls.set(JSON.stringify(call), call);
      }
      return super.escape(input, gfmContext, metadata);
    }
  }

  const cached = require.cache[LOCAL_BUILD];
  cached.exports = RecordingGfmEscape;
  try {
    const jasmine = new Jasmine({ projectBaseDir: path.resolve(__dirname, '../..') });
    await jasmine.loadConfigFile('test/jasmine.json');
    jasmine.exitOnCompletion = false;
    jasmine.clearReporters(); // no console output
    const result = await jasmine.execute();
    if (result.overallStatus !== 'passed') {
      throw new Error(`The spec suite did not pass (${result.overallStatus}), run npm test`);
    }
  } finally {
    cached.exports = GfmEscape;
  }
  return [...calls.values()];
}

module.exports = specInputs;
