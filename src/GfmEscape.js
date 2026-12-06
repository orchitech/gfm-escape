/**
 * `GfmEscape` is the only Markdown/CommonMark/GFM escaping implementation
 * that aims to be truly complete and survive back-translation.
 * @author Martin Cizek, Orchitech Solutions
 * @see https://github.com/orchitech/gfm-escape#readme
 * @license MIT
 * @module
 */

import UnionReplacer from 'union-replacer';
import Syntax from './Syntax';
import defaultSetup from './defaultSetup';
import applyProcessors from './utils/applyProcessors';

/**
 * Accept a predefined syntax also by its name, e.g. `'codeSpan'`.
 * @private
 */
const resolveSyntax = (syntax) => {
  if (typeof syntax !== 'string') {
    return syntax;
  }
  const resolved = Syntax[syntax];
  if (!(resolved instanceof Syntax)) {
    const names = Object.keys(Syntax).filter((name) => Syntax[name] instanceof Syntax);
    throw new TypeError(`Unknown syntax '${syntax}', expected one of: ${names.join(', ')}.`);
  }
  return resolved;
};

class GfmEscape {
  /**
   * Construct a new escaper based on the specified context, options and setup definition.
   * The instance is intended to be created once per GFM context and reused.
   * @param {Object} opts Escaping options for escaper setup and runtime.
   * @param {GfmEscape.Syntax|string} syntax The syntax we are escaping for, or its name.
   *  See {@link Syntax}.
   * @param {function} setup Callback that returns array of replaces to be applied in the
   *  for the specified syntax. See {@link GfmEscape.defaultSetup}.
   */
  constructor(opts, syntax = Syntax.text, setup = GfmEscape.defaultSetup) {
    this.syntax = resolveSyntax(syntax);
    this.opts = opts ? { ...opts } : {};
    this.replaces = [];
    this.preprocessors = [];
    this.postprocessors = [];
    setup(this.syntax).forEach(([replace, enabled]) => {
      if (enabled) {
        replace.call(this);
      }
    });
    this.replacer = new UnionReplacer(this.replaces, 'gm');
  }

  escape(input, gfmContext = {}, metadata = {}) {
    const escapeCtx = {
      escape: this,
      gfmContext,
      metadata,
    };
    let str = applyProcessors.call(escapeCtx, input, this.preprocessors);
    str = this.replacer.replace(str, escapeCtx);
    return applyProcessors.call(escapeCtx, str, this.postprocessors);
  }
}

GfmEscape.Syntax = Syntax;
GfmEscape.defaultSetup = defaultSetup;

export default GfmEscape;
