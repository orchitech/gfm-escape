// What a render of the escaper output must satisfy to show the input text.
// A check returns whether the render passes it, and a message to show when
// that is not what was expected: `not(check)` expects the render to fail it.

import type { CmarkRender } from './CmarkRender.ts';

interface CheckResult {
  pass: boolean;
  message: string;
}

export type Check = (render: CmarkRender) => CheckResult;

const result = (render: CmarkRender, pass: boolean, phrase: string): CheckResult => {
  const imperative = pass ? 'not to' : 'to';
  const expectMsg = `Expected '${render.md}' ${imperative} ${phrase}`;
  const whileMsg = `while it was rendered as '${render.node.outerHTML}'`;
  return { pass, message: `${expectMsg}, ${whileMsg}` };
};

export const not = (check: Check): Check => (render) => {
  const { pass, message } = check(render);
  return { pass: !pass, message };
};

/** Messages of the checks the render does not pass, empty if it passes all. */
export const failures = (render: CmarkRender, checks: readonly Check[]): string[] => checks
  .map((check) => check(render))
  .filter(({ pass }) => !pass)
  .map(({ message }) => message);

const normalizeSpace = (str: string): string => str.trim().replace(/[ \t\r\n]+/g, ' ');

// Percent-decode, or keep the string if it is not valid percent-encoding,
// e.g. a lone '%' in the input or in a link text.
const tryDecode = (decode: (s: string) => string, str: string): string => {
  try {
    return decode(str);
  } catch {
    return str;
  }
};
const decodeUri = (str: string): string => tryDecode(decodeURI, str);
const decodeUriComponent = (str: string): string => tryDecode(decodeURIComponent, str);

// cmark-gfm can trim a www link to a bare 'www', e.g. in 'www.*'
const stripAddedScheme = (dest: string, text: string): string => {
  if (dest.startsWith('http://www') && text.startsWith('www')) {
    return dest.replace(/^http:\/\//, '');
  }
  if (dest.startsWith('mailto:') && !text.startsWith('mailto:')) {
    return dest.replace(/^mailto:/, '');
  }
  return dest;
};

// Value read from the only node matching xpath, undefined if there is not exactly one.
const singleNodeValue = <T>(
  render: CmarkRender,
  xpath: string,
  read: (node: Element) => T,
): T | undefined => {
  const nodes = render.select(xpath);
  return nodes.length === 1 && nodes[0] ? read(nodes[0]) : undefined;
};

const links = (render: CmarkRender): Element[] => render.select('.//a');

export const containsNonLinkElements = (allowed: readonly string[] = []): Check => (render) => {
  const notAllowed = allowed.map((name) => ` and not(self::${name})`).join('');
  const pass = render.selectCount(`.//*[not(self::a)${notAllowed}]`) > 0;
  const except = ['links', ...allowed].join(', ');
  return result(render, pass, `contain any elements except ${except}`);
};

export const hasSingleChildNode = (): Check => (render) => {
  const pass = render.node.childNodes.length === 1;
  return result(render, pass, 'have single child node');
};

export const hasSameTextContentAs = (expected: string): Check => (render) => {
  const pass = normalizeSpace(render.node.textContent) === normalizeSpace(expected);
  return result(render, pass, `render the same text as '${expected}'`);
};

/** Any links, as many as `expected`, or exactly the links in `expected`. */
export const hasLinks = (expected?: number | readonly string[]): Check => (render) => {
  const hrefs = links(render).map((link) => link.getAttribute('href') ?? '');
  if (expected === undefined) {
    const pass = hrefs.length > 0;
    return result(render, pass, `render with ${pass ? 'any' : 'some'} links`); // grammar police
  }
  if (typeof expected === 'number') {
    return result(render, hrefs.length === expected, `render with ${expected} links`);
  }
  const expectedStr = `[${decodeUriComponent(expected.join(', '))}]`;
  const pass = `[${decodeUriComponent(hrefs.join(', '))}]` === expectedStr;
  return result(render, pass, `render with ${expectedStr} links`);
};

const isWwwLink = (link: Element): boolean => link.textContent.startsWith('www')
  && (link.getAttribute('href') ?? '').startsWith('http://www');

/** Links cmark-gfm makes of a text that starts with `www.`. */
export const hasWwwLinks = (): Check => (render) => {
  const pass = links(render).some(isWwwLink);
  return result(render, pass, `render with ${pass ? 'any' : 'some'} www links`);
};

/** Links whose text is a URL. */
export const hasUrlLinks = (): Check => (render) => {
  const pass = links(render).some((link) => /^(?:https?|ftp):/i.test(link.textContent));
  return result(render, pass, `render with ${pass ? 'any' : 'some'} URL links`);
};

export const hasLinkTextsFrom = (expected: string): Check => (render) => {
  const uriDecodedInput = decodeUriComponent(expected);
  const pass = links(render).every((link) => uriDecodedInput.includes(decodeUri(link.textContent)));
  return result(render, pass, `render with autolinks seen in '${expected}'`);
};

export const hasLinkTextsSameAsDestinations = (): Check => (render) => {
  const pass = links(render).every((link) => {
    const text = link.textContent;
    const dest = stripAddedScheme(link.getAttribute('href') ?? '', text);
    return decodeUri(text) === decodeUri(dest);
  });
  return result(render, pass, 'have link texts same as their destinations');
};

export const hasLinkTitle = (expected: string): Check => (render) => {
  const title = singleNodeValue(render, './/a', (a) => a.getAttribute('title'));
  return result(render, title === expected, `render a single link titled '${expected}'`);
};

export const hasImageAlt = (expected: string): Check => (render) => {
  const alt = singleNodeValue(render, './/img', (img) => img.getAttribute('alt') ?? '');
  const pass = alt !== undefined && normalizeSpace(alt) === normalizeSpace(expected);
  return result(render, pass, `render a single image with alt text '${expected}'`);
};

export const hasCodeSpanText = (expected: string): Check => (render) => {
  // Line endings in code spans render as spaces, see
  // https://spec.commonmark.org/0.31.2/#code-spans
  const expectedText = expected.replace(/\r\n|\r|\n/g, ' ');
  const text = singleNodeValue(render, './code', (code) => code.textContent);
  return result(render, text === expectedText, `render a code span with text '${expectedText}'`);
};
