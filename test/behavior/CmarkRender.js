'use strict';

const { execFileSync } = require('child_process');
const cmark = require('cmark-gfm');
const cmarkPackage = require('cmark-gfm/package.json');
const { JSDOM } = require('jsdom');

// CMARK_GFM_BIN: render with this cmark-gfm executable instead of the npm
// package cmark-gfm, which bundles cmark-gfm 0.29.0.gfm.0.
const { CMARK_GFM_BIN } = process.env;

// Config adapted from:
// https://github.com/clear-code/redmine_common_mark/blob/master/init.rb
// https://github.com/gitlabhq/gitlabhq/blob/master/lib/banzai/filter/markdown_engines/common_mark.rb
const cmarkDefaults = Object.freeze({
  validateUtf8: true,
  smart: false,
  liberalHtmltag: false,
  footnotes: false,
  strikethroughDoubleTilde: true,
  sourcepos: false,
  hardbreaks: false,
  unsafe: false,
  nobreaks: false,
  githubPreLang: false,
  fullInfoString: false,
  extensions: Object.freeze({
    autolink: true,
    strikethrough: true,
    table: true,
    tagfilter: true,
    // tasklist: false, // not mentioned in GitLab
  }),
});

const cmarkOptsForEscapeOpts = (opts) => {
  const cmarkOpts = { ...cmarkDefaults, extensions: { ...cmarkDefaults.extensions } };
  if (!opts.strikethrough) {
    cmarkOpts.extensions.strikethrough = false;
  }
  if (!opts.strikethrough || !opts.strikethrough.optimizeForDoubleTilde) {
    cmarkOpts.strikethroughDoubleTilde = false;
  }
  if (!opts.extAutolink) {
    cmarkOpts.extensions.autolink = false;
  }
  return cmarkOpts;
};

const renderHtml = (md, cmarkOpts) => {
  if (!CMARK_GFM_BIN) {
    return cmark.renderHtmlSync(md, cmarkOpts);
  }
  const args = [];
  Object.entries(cmarkOpts.extensions).forEach(([extension, enabled]) => {
    if (enabled) {
      args.push('-e', extension);
    }
  });
  if (cmarkOpts.strikethroughDoubleTilde) {
    args.push('--strikethrough-double-tilde');
  }
  if (cmarkOpts.validateUtf8) {
    args.push('--validate-utf8');
  }
  return execFileSync(CMARK_GFM_BIN, args, { input: md, encoding: 'utf8' });
};

const rendererVersion = () => (CMARK_GFM_BIN
  ? `${CMARK_GFM_BIN}: ${execFileSync(CMARK_GFM_BIN, ['--version'], { encoding: 'utf8' }).split('\n')[0]}`
  : `npm package cmark-gfm ${cmarkPackage.version}`);

// One window for all renders: a JSDOM window takes megabytes and is not
// released soon after use. Each render is parsed into its own element.
let sharedWindow;
const parseHtml = (html) => {
  if (!sharedWindow) {
    sharedWindow = new JSDOM('<!DOCTYPE html><html><body></body></html>').window;
  }
  const body = sharedWindow.document.createElement('body');
  body.innerHTML = html;
  return body;
};

const renderedCmarkNode = (body) => {
  let root = body;
  root.normalize();
  // unwrap <p> tag
  if (root.hasChildNodes() && root.childNodes.length === 1) {
    const childNode = root.childNodes[0];
    if (childNode.nodeName.toUpperCase() === 'P') {
      root = childNode;
    }
  }
  return root;
};

class CmarkRender {
  constructor(md, escapeOpts) {
    const cmarkOpts = cmarkOptsForEscapeOpts(escapeOpts);
    const html = renderHtml(md, cmarkOpts).replace(/\r?\n$/, '');
    this.md = md;
    this.html = html;
    this.node = renderedCmarkNode(parseHtml(html));
    this.window = sharedWindow;
    this.extAutolink = cmarkOpts.extensions.autolink;
  }

  select(xpath) {
    const arr = [];
    const { ORDERED_NODE_ITERATOR_TYPE } = this.window.XPathResult;
    const doc = this.node.ownerDocument;
    const it = doc.evaluate(xpath, this.node, null, ORDERED_NODE_ITERATOR_TYPE);
    let node;
    while ((node = it.iterateNext())) {
      arr.push(node);
    }
    return arr;
  }

  select1(xpath) {
    const nodes = this.select(xpath);
    if (nodes.length !== 1) {
      throw new Error(`Exactly one result expected for select1('${xpath}').`);
    }
    return nodes[0];
  }

  selectCount(xpath) {
    const countXpath = `count(${xpath})`;
    const { NUMBER_TYPE } = this.window.XPathResult;
    const doc = this.node.ownerDocument;
    return doc.evaluate(countXpath, this.node, null, NUMBER_TYPE).numberValue;
  }
}

CmarkRender.rendererVersion = rendererVersion;

module.exports = CmarkRender;
