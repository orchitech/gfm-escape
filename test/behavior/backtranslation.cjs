const CmarkRender = require('./CmarkRender.cjs');
const cmarkRenderMatchers = require('./cmarkRenderMatchers.cjs');
const { Syntax } = require('../../dist/gfm-escape.cjs');

const SOME_URL = 'https://orchi.tech';
const SOME_TEXT = 'GfmEscape';

// Place the escaper output into the GFM construct of the syntax.
// `x` is the metadata the escaper filled in.
const syntaxCreators = {
  text: (md) => md,
  linkText: (md) => `[${md}](${SOME_URL})`,
  imageText: (md) => `![${md}](${SOME_URL})`,
  linkDestination: (md) => `[${SOME_TEXT}](${md})`,
  linkTitle: (md, x) => `[${SOME_TEXT}](${SOME_URL} ${x.startDelimiter}${md}${x.endDelimiter})`,
  cmAutolink: (md) => `<${md}>`,
  codeSpan: (md) => `\`${md}\``,
};

// Elements other than links the syntax is expected to render.
const syntaxElements = {
  imageText: ['img'],
  codeSpan: ['code'],
};

// What the render must satisfy: [matcher name, ...expected], or with 'not'
// in front for a negated matcher. Matchers are in cmarkRenderMatchers.cjs.
const syntaxChecks = {
  text: (render, input) => [
    ['toHaveSameTextContentAs', input],
    ...(render.extAutolink ? [] : [['not', 'toHaveLinks']]),
    ['toHaveLinkTextsSameAsDestinations'],
    ['toHaveLinkTextsFrom', input],
  ],
  linkText: (render, input) => [
    ['toHaveSingleChildNode'],
    ['toHaveSameTextContentAs', input],
    ['toHaveLinks', [SOME_URL]],
  ],
  imageText: (render, input) => [
    ['toHaveSingleChildNode'],
    ['toHaveImageAlt', input],
  ],
  linkDestination: (render, input) => [
    ['toHaveSingleChildNode'],
    ['toHaveSameTextContentAs', SOME_TEXT],
    ['toHaveLinks', [input]],
  ],
  linkTitle: (render, input) => [
    ['toHaveSingleChildNode'],
    ['toHaveSameTextContentAs', SOME_TEXT],
    ['toHaveLinks', [SOME_URL]],
    ['toHaveLinkTitle', input],
  ],
  cmAutolink: (render, input) => [
    ['toHaveSingleChildNode'],
    ['toHaveLinks', 1],
    ['toHaveLinkTextsSameAsDestinations'],
    Syntax.cmAutolink.wouldBeUnaltered(input)
      ? ['toHaveSameTextContentAs', input]
      : ['toHaveLinkTextsFrom', input],
  ],
  codeSpan: (render, input) => [
    ['toHaveSingleChildNode'],
    ['toHaveCodeSpanText', input],
  ],
};

/**
 * The GFM construct to render the escaper output in, or null if rendering
 * back is not supported for the syntax in the context.
 */
const contextualSyntax = (syntaxName, gfmContext) => {
  if (syntaxName === 'text') {
    if (gfmContext.inTable) {
      // TODO: support table backtranslating
      return null;
    }
    if (gfmContext.inLink) {
      return 'linkText';
    }
    if (gfmContext.inImage) {
      return 'imageText';
    }
  }
  return syntaxName;
};

/**
 * Render escaped text in the GFM construct of its syntax and context, using
 * cmark-gfm settings matching the escaping options.
 * @param {Object} subject escaping: { syntaxName, gfmContext, opts }
 * @param {string} input the text before escaping
 * @param {string} md the escaper output
 * @param {Object} metadata the metadata the escaper filled in
 * @returns {{render: CmarkRender, checks: Object[]}|null} the render and the
 *  checks it must pass ({ negate, name, args }), or null if not supported
 */
function backtranslation({ syntaxName, gfmContext, opts }, input, md, metadata) {
  const ctxSyntax = contextualSyntax(syntaxName, gfmContext);
  if (!ctxSyntax) {
    return null;
  }
  const render = new CmarkRender(syntaxCreators[ctxSyntax](md, metadata), opts);
  const checks = [['not', 'toContainNonLinkElements', syntaxElements[ctxSyntax]]]
    .concat(syntaxChecks[ctxSyntax](render, input))
    .map((check) => {
      const negate = check[0] === 'not';
      const [name, ...args] = negate ? check.slice(1) : check;
      return { negate, name, args };
    });
  return { render, checks };
}

/**
 * Messages of the checks the render fails, empty if it renders back.
 */
function backtranslationFailures({ render, checks }) {
  return checks.reduce((messages, { negate, name, args }) => {
    const result = cmarkRenderMatchers[name]().compare(render, ...args);
    return result.pass === negate ? messages.concat([result.message]) : messages;
  }, []);
}

module.exports = {
  contextualSyntax,
  backtranslation,
  backtranslationFailures,
};
