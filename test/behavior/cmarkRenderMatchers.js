const failMsg = (render, pass, phrase) => {
  const imperative = pass ? 'not to' : 'to';
  const expectMsg = `Expected '${render.md}' ${imperative} ${phrase}`;
  const whileMsg = `while it was rendered as '${render.node.outerHTML}'`;
  return `${expectMsg}, ${whileMsg}`;
};

const normalizeSpace = (str) => str.trim().replace(/[ \t\r\n]+/g, ' ');

// cmark-gfm can trim a www link to a bare 'www', e.g. in 'www.*'
const stripAddedScheme = (dest, text) => {
  if (dest.startsWith('http://www') && text.startsWith('www')) {
    return dest.replace(/^http:\/\//, '');
  }
  if (dest.startsWith('mailto:') && !text.startsWith('mailto:')) {
    return dest.replace(/^mailto:/, '');
  }
  return dest;
};

// Value read from the only node matching xpath, undefined if there is not exactly one.
const singleNodeValue = (render, xpath, read) => {
  const nodes = render.select(xpath);
  return nodes.length === 1 ? read(nodes[0]) : undefined;
};

module.exports = {
  toContainNonLinkElements: () => ({
    compare: (render, allowed = []) => {
      const notAllowed = allowed.map((name) => ` and not(self::${name})`).join('');
      const pass = render.selectCount(`.//*[not(self::a)${notAllowed}]`) > 0;
      const except = ['links', ...allowed].join(', ');
      return {
        pass,
        message: failMsg(render, pass, `contain any elements except ${except}`),
      };
    },
  }),
  toHaveSingleChildNode: () => ({
    compare: (render) => {
      const pass = render.node.childNodes.length === 1;
      return {
        pass,
        message: failMsg(render, pass, 'have single child node'),
      };
    },
  }),
  toHaveSameTextContentAs: () => ({
    compare: (render, expected) => {
      const pass = normalizeSpace(render.node.textContent) === normalizeSpace(expected);
      return {
        pass,
        message: failMsg(render, pass, `render the same text as '${expected}'`),
      };
    },
  }),
  toHaveLinks: () => ({
    compare: (render, expected) => {
      const links = render.select('.//a').map((link) => link.getAttribute('href'));
      let pass;
      let expectedStr;
      if (expected === undefined) {
        pass = links.length > 0;
        expectedStr = pass ? 'any' : 'some'; // grammar police
      } else if (Array.isArray(expected)) {
        expectedStr = `[${decodeURIComponent(expected.join(', '))}]`;
        pass = `[${decodeURIComponent(links.join(', '))}]` === expectedStr;
      } else {
        pass = links.length === expected;
        expectedStr = expected;
      }
      return {
        pass,
        message: failMsg(render, pass, `render with ${expectedStr} links`),
      };
    },
  }),
  toHaveLinkTextsFrom: () => ({
    compare: (render, expected) => {
      const uriDecodedInput = decodeURIComponent(expected);
      const pass = render.select('.//a').reduce((acc, link) => {
        const text = link.textContent;
        return acc && uriDecodedInput.includes(decodeURI(text));
      }, true);
      return {
        pass,
        message: failMsg(render, pass, `render with autolinks seen in '${expected}'`),
      };
    },
  }),
  toHaveLinkTextsSameAsDestinations: () => ({
    compare: (render) => {
      const pass = render.select('.//a').reduce((acc, link) => {
        const text = link.textContent;
        const dest = stripAddedScheme(link.getAttribute('href'), text);
        return acc && decodeURI(text) === decodeURI(dest);
      }, true);
      return {
        pass,
        message: failMsg(render, pass, 'have link texts same as their destinations'),
      };
    },
  }),
  toHaveLinkTitle: () => ({
    compare: (render, expected) => {
      const title = singleNodeValue(render, './/a', (a) => a.getAttribute('title'));
      const pass = title === expected;
      return {
        pass,
        message: failMsg(render, pass, `render a single link titled '${expected}'`),
      };
    },
  }),
  toHaveImageAlt: () => ({
    compare: (render, expected) => {
      const alt = singleNodeValue(render, './/img', (img) => img.getAttribute('alt'));
      const pass = alt !== undefined && normalizeSpace(alt) === normalizeSpace(expected);
      return {
        pass,
        message: failMsg(render, pass, `render a single image with alt text '${expected}'`),
      };
    },
  }),
  toHaveCodeSpanText: () => ({
    compare: (render, expected) => {
      // Line endings in code spans render as spaces, see
      // https://spec.commonmark.org/0.31.2/#code-spans
      const expectedText = expected.replace(/\r\n|\r|\n/g, ' ');
      const text = singleNodeValue(render, './code', (code) => code.textContent);
      const pass = text === expectedText;
      return {
        pass,
        message: failMsg(render, pass, `render a code span with text '${expectedText}'`),
      };
    },
  }),
};
