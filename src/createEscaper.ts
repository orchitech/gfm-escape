/**
 * createEscaper() gives one function for each Markdown construction. A
 * function returns the whole construction with its delimiters and escapes
 * what is inside for that place, so there is nothing left to put together.
 */
import {
  CmAutolinkEscaper,
  CodeSpanEscaper,
  LinkDestinationEscaper,
  LinkTitleEscaper,
  TextEscaper,
  type EscapeContext as CoreContext,
  type LinkTitleOptions,
  type TextOptions,
} from './core/index.ts';

/** Escaping options, see README. */
export type EscapeOptions = TextOptions & LinkTitleOptions;

/** Where the output goes, see README. */
export type EscapeContext = Pick<CoreContext, 'inLink' | 'inImage' | 'inTable' | 'atLineStart'>;

/** The text of a link is given as plain text, or as Markdown that is ready. */
export type Link = {
  href: string;
  /** Nothing is written for `null` or an empty title */
  title?: string | null;
} & (
  | { text: string; markdown?: undefined }
  | { markdown: string; text?: undefined }
);

export interface Image {
  src: string;
  alt?: string | null;
  /** Nothing is written for `null` or an empty title */
  title?: string | null;
}

/**
 * The functions take plain text and return Markdown. They need no `this`,
 * so they can be taken out of the object. The context tells where the whole
 * output goes: what is inside a link or an image is escaped for it without
 * being told.
 */
export interface Escaper {
  /** Text in a paragraph, a heading, a table cell or a link */
  readonly text: (input: string, context?: EscapeContext) => string;
  /** `` `input` ``, or '' for an empty input, which no code span can have */
  readonly codeSpan: (input: string, context?: EscapeContext) => string;
  /** `[text](href "title")` */
  readonly link: (link: Link, context?: EscapeContext) => string;
  /** `![alt](src "title")` */
  readonly image: (image: Image, context?: EscapeContext) => string;
  /**
   * `<url>` for a URL with the `http`, `https` or `ftp` scheme or an e-mail
   * address. `null` if it cannot be an autolink that reads as the input, and
   * in a link, which cannot have another link inside.
   */
  readonly autolink: (url: string, context?: EscapeContext) => string | null;
  /** The destination in `[text](destination)`, for links put together by the caller */
  readonly linkDestination: (url: string, context?: EscapeContext) => string;
  /** `"title"` with the delimiters, for links put together by the caller */
  readonly linkTitle: (title: string, context?: EscapeContext) => string;
}

const OPTION_NAMES: Readonly<Record<keyof EscapeOptions, true>> = {
  strikethrough: true,
  extAutolink: true,
  table: true,
  emphasisNonDelimiters: true,
  linkTitle: true,
};

/** The options with GFM on unless turned off. An unknown name throws. */
function withDefaults(options: EscapeOptions): EscapeOptions {
  const names = Object.keys(OPTION_NAMES);
  for (const name of Object.keys(options)) {
    if (names.indexOf(name) < 0) {
      throw new TypeError(`Unknown option '${name}', expected one of: ${names.join(', ')}.`);
    }
  }
  const { strikethrough = true, extAutolink = true, table = true } = options;
  return Object.assign({}, options, { strikethrough, extAutolink, table });
}

/** The context inside a construction, which starts with its delimiter. */
function inside(context: EscapeContext | undefined, own: EscapeContext): EscapeContext {
  return Object.assign({}, context, { atLineStart: false }, own);
}

/**
 * Create the functions that write Markdown, meant to be created once and
 * shared.
 * @param options escaping options, see README. Unlike with `GfmEscape`,
 * `strikethrough`, `extAutolink` and `table` are on unless turned off.
 */
export function createEscaper(options?: EscapeOptions | null): Escaper {
  const opts = withDefaults(options ?? {});
  const textEscaper = new TextEscaper(opts);
  const codeSpanEscaper = new CodeSpanEscaper();
  const destinationEscaper = new LinkDestinationEscaper();
  const titleEscaper = new LinkTitleEscaper(opts);
  const autolinkEscaper = new CmAutolinkEscaper();

  // JavaScript callers may give null for a context, hence `?? {}`

  const linkDestination: Escaper['linkDestination'] = (url, context) => (
    destinationEscaper.escape(url, context ?? {})
  );

  const linkTitle: Escaper['linkTitle'] = (title, context) => {
    const { start, content, end } = titleEscaper.escape(title, inside(context, {}));
    return `${start}${content}${end}`;
  };

  /** What follows the brackets of a link and an image */
  const target = (url: string, title: string | null | undefined, context?: EscapeContext) => {
    const destination = linkDestination(url, context);
    return title ? `(${destination} ${linkTitle(title, context)})` : `(${destination})`;
  };

  return {
    text: (input, context) => textEscaper.escape(input, context ?? {}),

    codeSpan(input, context) {
      if (input === '') {
        return '';
      }
      const { fence, padding, content } = codeSpanEscaper.escape(input, context ?? {});
      return `${fence}${padding}${content}${padding}${fence}`;
    },

    link({ text, markdown, href, title }, context) {
      const content = text === undefined
        ? markdown
        : textEscaper.escape(text, inside(context, { inLink: true }));
      return `[${content}]${target(href, title, context)}`;
    },

    image({ src, alt, title }, context) {
      const content = textEscaper.escape(alt ?? '', inside(context, { inImage: true }));
      return `![${content}]${target(src, title, context)}`;
    },

    autolink(url, context) {
      const possible = !context?.inLink
        && CmAutolinkEscaper.isEncodable(url)
        && CmAutolinkEscaper.readsAsInput(url);
      return possible ? `<${autolinkEscaper.escape(url, context ?? {})}>` : null;
    },

    linkDestination,
    linkTitle,
  };
}
