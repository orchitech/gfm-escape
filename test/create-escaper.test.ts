import { describe, expect, it } from 'vitest';
import type { EscapeContext, EscapeOptions, Image, Link } from '../src/index.ts';
import { CmarkRender } from './behavior/CmarkRender.ts';
import GfmEscape, { createEscaper } from './gfmEscape.ts';

const md = createEscaper();
const GFM = { strikethrough: true, extAutolink: true };

// What JavaScript callers may pass, though the types refuse it
const NO_CONTEXT = null as unknown as EscapeContext;

const IN_TABLE: EscapeContext = { inTable: true };

/** The only node the output renders to, in a paragraph. */
function renderNode(output: string): Element {
  const { node } = new CmarkRender(output, GFM);
  expect(node.childNodes).toHaveLength(1);
  return node.firstChild as Element;
}

/** The only node the output renders to, in a table cell with another one after it. */
function renderInCell(output: string): Element {
  const render = new CmarkRender(`| a | b |\n| - | - |\n| ${output} | next |`, GFM);
  const cells = render.select('.//td');
  expect(cells.map((cell) => cell.childNodes.length)).toEqual([1, 1]);
  expect(cells[1]?.textContent).toBe('next');
  return cells[0]?.firstChild as Element;
}

const renderers: [string, EscapeContext, (output: string) => Element][] = [
  ['a paragraph', {}, renderNode],
  ['a table cell', IN_TABLE, renderInCell],
];

describe('createEscaper: text', () => {
  it('escapes as the text syntax does', () => {
    expect(md.text('# 1 snake_case *x*')).toBe('\\# 1 snake_case \\*x\\*');
    expect(md.text('# a', { atLineStart: false })).toBe('# a');
    expect(md.text('a|b', IN_TABLE)).toBe('a\\|b');
    expect(md.text('www.a.cz/*x*y', { inLink: true })).toBe('www.a.cz/\\*x\\*y');
  });
});

describe('createEscaper: codeSpan', () => {
  it.each([
    ['a', '`a`'],
    ['a`b', '``a`b``'],
    ['`a`', '`` `a` ``'],
    ['*a* \\', '`*a* \\`'],
    // no code span can be empty, and a pair of backticks would be text
    ['', ''],
  ])('writes the backticks: %j', (input, expected) => {
    expect(md.codeSpan(input)).toBe(expected);
  });

  it('escapes pipes in a table', () => {
    expect(md.codeSpan('a|b', IN_TABLE)).toBe('`a\\|b`');
  });

  it.each(renderers)('renders back in %s', (_, context, render) => {
    for (const input of ['a|b', '``a|`b` ', ' | ', '\\|']) {
      const code = render(md.codeSpan(input, context));
      expect(code.nodeName).toBe('CODE');
      expect(code.textContent).toBe(input);
    }
  });
});

describe('createEscaper: link', () => {
  it.each<[Link, string]>([
    [{ text: 'a', href: '/x' }, '[a](/x)'],
    [
      { text: 'see www.a.cz [1]', href: 'https://a.cz/(x) y', title: 'say "hi"' },
      '[see www.a.cz \\[1\\]](https://a.cz/\\(x\\)%20y \'say "hi"\')',
    ],
    [{ text: 'a', href: '' }, '[a](<>)'],
    [{ text: 'a', href: '', title: 'b' }, '[a](<> "b")'],
    [{ text: 'a', href: '/x', title: null }, '[a](/x)'],
    [{ text: 'a', href: '/x', title: '' }, '[a](/x)'],
    // the text and the title follow their delimiters, so they start no line
    [{ text: '# a', href: '/x', title: '- b' }, '[# a](/x "- b")'],
    [{ text: 'a\n# b', href: '/x' }, '[a\n\\# b](/x)'],
    [{ text: '', href: '/x' }, '[](/x)'],
  ])('writes the whole link: %j', (link, expected) => {
    expect(md.link(link)).toBe(expected);
  });

  it('takes the text as Markdown', () => {
    const markdown = md.codeSpan('a]b', { inLink: true });
    expect(md.link({ markdown, href: '/x' })).toBe('[`a]b`](/x)');
    expect(md.link({ markdown: '', href: '/x' })).toBe('[](/x)');
  });

  it('escapes every part for a table', () => {
    expect(md.link({ text: 'a|b', href: '/c|d', title: 'e|f' }, IN_TABLE))
      .toBe('[a\\|b](/c\\|d "e\\|f")');
  });

  it.each(renderers)('renders back in %s', (_, context, render) => {
    const link = { text: '*a* [b|c] www.x.cz/_d_ <e>', href: '/a(b|c)&amp;"d"', title: '"a" \'b\' (c|d) \\' };
    const a = render(md.link(link, context));
    expect(a.nodeName).toBe('A');
    expect(a.textContent).toBe(link.text);
    expect(a.children).toHaveLength(0);
    expect(decodeURI(a.getAttribute('href') ?? '')).toBe(link.href);
    expect(a.getAttribute('title')).toBe(link.title);
  });
});

describe('createEscaper: image', () => {
  it.each<[Image, string]>([
    [{ alt: '[Image] *a*', src: '/a b.png' }, '![\\[Image\\] \\*a\\*](/a%20b.png)'],
    [{ src: '/a.png' }, '![](/a.png)'],
    [{ alt: null, src: '/a.png', title: null }, '![](/a.png)'],
    [{ alt: '- a', src: '/a.png', title: 'b' }, '![- a](/a.png "b")'],
    // cmark-gfm makes no extended autolink in the description
    [{ alt: 'www.a.cz/*b*c', src: '/a.png' }, '![www.a.cz/\\*b\\*c](/a.png)'],
  ])('writes the whole image: %j', (image, expected) => {
    expect(md.image(image)).toBe(expected);
  });

  it.each(renderers)('renders back in %s', (_, context, render) => {
    const image = { alt: '*a* [b|c] www.x.cz/_d_', src: '/a|b.png', title: 'c|d' };
    const img = render(md.image(image, context));
    expect(img.nodeName).toBe('IMG');
    expect(img.getAttribute('alt')).toBe(image.alt);
    expect(decodeURIComponent(img.getAttribute('src') ?? '')).toBe(image.src);
    expect(img.getAttribute('title')).toBe(image.title);
  });

  it('renders back in a link', () => {
    const markdown = md.image({ alt: 'www.x.cz [a]', src: '/a.png' }, { inLink: true });
    const a = renderNode(md.link({ markdown, href: '/x' }));
    expect(a.nodeName).toBe('A');
    expect(a.querySelector('img')?.getAttribute('alt')).toBe('www.x.cz [a]');
  });
});

describe('createEscaper: autolink', () => {
  it.each([
    ['https://a.cz/x', '<https://a.cz/x>'],
    ['a_@b.cz', '<a_@b.cz>'],
    // `&amp;` reads as `&`, so the text of the autolink is the URL
    ['https://a.cz/?a=&lt;', '<https://a.cz/?a=&amp;lt;>'],
  ])('writes the whole autolink: %j', (url, expected) => {
    expect(md.autolink(url)).toBe(expected);
  });

  it.each([
    ['/rel', {}],
    ['www.a.cz', {}],
    // the text would show %20
    ['https://a.cz/a b', {}],
    ['https://a.cz/<a>', {}],
    ['https://a.cz/', { inLink: true }],
  ])('gives null where there can be none: %j %j', (url, context) => {
    expect(md.autolink(url, context)).toBeNull();
  });

  it.each(renderers)('renders back in %s', (_, context, render) => {
    for (const url of ['https://a.cz/*a*|b&copy;', 'ftp://a.cz/`a`~~\\|']) {
      const a = render(md.autolink(url, context) ?? '');
      expect(a.nodeName).toBe('A');
      expect(a.textContent).toBe(url);
    }
  });
});

describe('createEscaper: linkDestination and linkTitle', () => {
  it('write the parts of a link', () => {
    expect(md.linkDestination('/a (b)|c')).toBe('/a%20\\(b\\)|c');
    expect(md.linkDestination('')).toBe('<>');
    expect(md.linkTitle('# a "b"')).toBe('\'# a "b"\'');
    expect(md.linkTitle('')).toBe('""');
    expect(md.linkDestination('a|b', IN_TABLE)).toBe('a\\|b');
    expect(md.linkTitle('a|b', IN_TABLE)).toBe('"a\\|b"');
  });
});

describe('createEscaper: options', () => {
  const input = 'a ~b~ *https://a.cz*\n|-|';

  it('has GFM on unless turned off', () => {
    const on = 'a \\~b\\~ \\*https://a.cz&ast;\n\\|-\\|';
    expect(md.text(input)).toBe(on);
    expect(createEscaper({}).text(input)).toBe(on);
    expect(createEscaper(null).text(input)).toBe(on);
    expect(createEscaper({ strikethrough: undefined, linkTitle: true }).text(input)).toBe(on);
    expect(createEscaper({ strikethrough: false, extAutolink: false, table: false }).text(input))
      .toBe('a ~b~ \\*https://a.cz\\*\n|-|');
  });

  it('takes the suboptions', () => {
    const custom = createEscaper({
      extAutolink: { breakWww: true, breaker: '<nolink>' },
      linkTitle: { delimiters: '\'' },
    });
    expect(custom.text('www.a.cz')).toBe('www<nolink>.a.cz');
    expect(custom.link({ text: 'a', href: '/x', title: 'it\'s' })).toBe('[a](/x \'it\\\'s\')');
  });

  it.each(['tables', 'inTable', 'constructor', '__proto__'])('refuses an unknown name: %s', (name) => {
    const options = JSON.parse(`{ "${name}": true }`) as EscapeOptions;
    expect(() => createEscaper(options)).toThrow(TypeError);
    expect(() => createEscaper(options)).toThrow(
      `Unknown option '${name}', expected one of: strikethrough, extAutolink, table, emphasisNonDelimiters, linkTitle.`,
    );
  });

  it('leaves the options and the context as they are', () => {
    const options: EscapeOptions = Object.freeze({ table: false });
    const context: EscapeContext = Object.freeze({ inTable: true });
    const escaper = createEscaper(options);
    expect(escaper.link({ text: 'a|b', href: '/x', title: 'c' }, context)).toBe('[a\\|b](/x "c")');
  });
});

describe('createEscaper: calls', () => {
  it('needs no `this`', () => {
    const { text, link } = createEscaper();
    expect(text('*a*')).toBe('\\*a\\*');
    expect(link({ text: 'a', href: '/x', title: 'b' })).toBe('[a](/x "b")');
  });

  it('takes null for no context', () => {
    expect(md.text('# a', NO_CONTEXT)).toBe('\\# a');
    expect(md.codeSpan('a|b', NO_CONTEXT)).toBe('`a|b`');
    expect(md.link({ text: 'a', href: '/x', title: 'b' }, NO_CONTEXT)).toBe('[a](/x "b")');
    expect(md.image({ alt: 'a', src: '/x' }, NO_CONTEXT)).toBe('![a](/x)');
    expect(md.autolink('https://a.cz', NO_CONTEXT)).toBe('<https://a.cz>');
    expect(md.linkDestination('/x', NO_CONTEXT)).toBe('/x');
    expect(md.linkTitle('a', NO_CONTEXT)).toBe('"a"');
  });

  it('leaves the defaults of GfmEscape alone', () => {
    expect(new GfmEscape().escape('~a~ *https://a.cz*')).toBe('~a~ \\*https://a.cz\\*');
  });
});
