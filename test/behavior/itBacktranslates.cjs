const { contextualSyntax, backtranslation } = require('./backtranslation.cjs');

/**
 * Assert that the string escapes and renders back to itself using cmark-gfm.
 * Expects `this.subject` to be the escaper and the cmark render matchers to
 * be added.
 * @param {string|array} input string to test for backtranslation
 */
function itBacktranslates(input) {
  let inputStr = input;
  let gfmContext = {};
  if (Array.isArray(input)) {
    [inputStr, gfmContext] = input;
    gfmContext = gfmContext || {};
  }
  if (gfmContext.inTable) {
    // TODO: provide syntax rendering and backtranslation also for contextual escaping
    return;
  }
  it(`renders '${inputStr}' to matching output`, function backtranslate() {
    const syntaxName = this.subject.syntax.name;
    if (!contextualSyntax(syntaxName, gfmContext)) {
      // unsupported
      return;
    }
    const metadata = {};
    const md = this.subject.escape(inputStr, gfmContext, metadata);
    const { render, checks } = backtranslation(
      { syntaxName, gfmContext, opts: this.subject.opts },
      inputStr,
      md,
      metadata,
    );
    checks.forEach(({ negate, name, args }) => {
      const expectation = negate ? expect(render).not : expect(render);
      expectation[name](...args);
    });
  });
}

module.exports = itBacktranslates;
