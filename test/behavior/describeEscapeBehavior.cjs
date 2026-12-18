const itProducesExpectedOutput = require('./itProducesExpectedOutput.cjs');
const itBacktranslates = require('./itBacktranslates.cjs');
const cmarkRenderMatchers = require('./cmarkRenderMatchers.cjs');

function describeEscapeBehavior(suite, escaper, cases) {
  describe(suite, () => {
    beforeEach(function prepare() {
      this.subject = escaper;
      jasmine.addMatchers(cmarkRenderMatchers);
    });
    cases.forEach((entry) => {
      if (Array.isArray(entry) && typeof entry[1] === 'string') {
        const [input, expected] = entry;
        itProducesExpectedOutput(input, expected);
        itBacktranslates(input);
      } else {
        itBacktranslates(entry);
      }
    });
  });
}

module.exports = describeEscapeBehavior;
