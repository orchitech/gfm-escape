import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import cmark from 'cmark-gfm';
import { JSDOM, type DOMWindow } from 'jsdom';
import type { EscapeOptions } from '../../tools/builds.ts';

// CMARK_GFM_BIN: render with this cmark-gfm executable instead of the npm
// package cmark-gfm, which bundles cmark-gfm 0.29.0.gfm.0.
const { CMARK_GFM_BIN } = process.env;

type CmarkOptions = Omit<cmark.IOptions, 'sourcerepos'> & { extensions: cmark.IExtensions };

// Config adapted from:
// https://github.com/clear-code/redmine_common_mark/blob/master/init.rb
// https://github.com/gitlabhq/gitlabhq/blob/master/lib/banzai/filter/markdown_engines/common_mark.rb
const cmarkDefaults: Readonly<CmarkOptions> = Object.freeze({
  validateUtf8: true,
  smart: false,
  liberalHtmltag: false,
  footnotes: false,
  strikethroughDoubleTilde: true,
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
    tasklist: false, // not mentioned in GitLab
  }),
});

const cmarkOptsForEscapeOpts = (opts: EscapeOptions): CmarkOptions => {
  const { strikethrough, extAutolink } = opts;
  return {
    ...cmarkDefaults,
    strikethroughDoubleTilde: typeof strikethrough === 'object' && strikethrough.optimizeForDoubleTilde === true,
    extensions: {
      ...cmarkDefaults.extensions,
      strikethrough: Boolean(strikethrough),
      autolink: Boolean(extAutolink),
    },
  };
};

const renderHtml = (md: string, cmarkOpts: CmarkOptions): string => {
  if (!CMARK_GFM_BIN) {
    return cmark.renderHtmlSync(md, cmarkOpts);
  }
  const args = Object.entries(cmarkOpts.extensions)
    .filter(([, enabled]) => enabled)
    .flatMap(([extension]) => ['-e', extension]);
  if (cmarkOpts.strikethroughDoubleTilde) {
    args.push('--strikethrough-double-tilde');
  }
  if (cmarkOpts.validateUtf8) {
    args.push('--validate-utf8');
  }
  return execFileSync(CMARK_GFM_BIN, args, { input: md, encoding: 'utf8' });
};

export const rendererVersion = (): string => {
  if (CMARK_GFM_BIN) {
    const version = execFileSync(CMARK_GFM_BIN, ['--version'], { encoding: 'utf8' }).split('\n')[0] ?? '';
    return `${CMARK_GFM_BIN}: ${version}`;
  }
  const cmarkPackage = createRequire(import.meta.url)('cmark-gfm/package.json') as { version: string };
  return `npm package cmark-gfm ${cmarkPackage.version}`;
};

// One window for all renders: a JSDOM window takes megabytes and is not
// released soon after use. Each render is parsed into its own element.
let sharedWindow: DOMWindow | undefined;
const getWindow = (): DOMWindow => {
  sharedWindow ??= new JSDOM('<!DOCTYPE html><html><body></body></html>').window;
  return sharedWindow;
};

const parseHtml = (html: string): HTMLElement => {
  const body = getWindow().document.createElement('body');
  body.innerHTML = html;
  return body;
};

const renderedCmarkNode = (body: HTMLElement): HTMLElement => {
  body.normalize();
  // unwrap <p> tag
  const [child] = body.childNodes;
  if (body.childNodes.length === 1 && child?.nodeName.toUpperCase() === 'P') {
    return child as HTMLElement;
  }
  return body;
};

/** Escaper output rendered in cmark-gfm with settings matching the escaping options. */
export class CmarkRender {
  readonly md: string;
  readonly html: string;
  /** The rendered element, or the paragraph if it renders as a single one. */
  readonly node: HTMLElement;
  readonly extAutolink: boolean;

  constructor(md: string, escapeOpts: EscapeOptions) {
    const cmarkOpts = cmarkOptsForEscapeOpts(escapeOpts);
    this.md = md;
    this.html = renderHtml(md, cmarkOpts).replace(/\r?\n$/, '');
    this.node = renderedCmarkNode(parseHtml(this.html));
    this.extAutolink = cmarkOpts.extensions.autolink;
  }

  select(xpath: string): Element[] {
    const { document, XPathResult } = getWindow();
    const type = XPathResult.ORDERED_NODE_ITERATOR_TYPE;
    const result = document.evaluate(xpath, this.node, null, type);
    const elements: Element[] = [];
    for (let node = result.iterateNext(); node; node = result.iterateNext()) {
      elements.push(node as Element);
    }
    return elements;
  }

  selectCount(xpath: string): number {
    const { document, XPathResult } = getWindow();
    return document.evaluate(`count(${xpath})`, this.node, null, XPathResult.NUMBER_TYPE).numberValue;
  }
}
