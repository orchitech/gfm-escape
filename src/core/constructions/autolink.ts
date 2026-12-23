/**
 * Extended autolinks: www and URL autolinks, which cmark-gfm finds in text
 * without any delimiters.
 * https://github.github.com/gfm/#autolinks-extension-
 *
 * The rules follow cmark-gfm 0.29.0.gfm.14 rather than the spec:
 * https://github.com/github/cmark-gfm/blob/0.29.0.gfm.14/extensions/autolink.c
 *
 * An autolink stays a link (README, `extAutolink`). cmark-gfm takes the text
 * of the link from the source, where an escape would show, so the link is
 * written as it is. Where cmark-gfm would take more into the link than the
 * input means, the output ends the link there: with entity references,
 * a CommonMark autolink or a breaker, as `allowedTransformations` says.
 *
 * Emails need no construction of their own. cmark-gfm finds them in the text
 * left after inline parsing, so the text rules escape them as any other text.
 */
import ALPHA_ENTITY_REFERENCES from '../../generated/alpha-entity-references.ts';
import CMARK_UNICODE from '../../generated/cmark-unicode.ts';
import {
  BACKSLASH,
  CR,
  DOT,
  FF,
  HYPHEN,
  LF,
  SPACE,
  TAB,
  UNDERSCORE,
  isAsciiAlpha,
  isAsciiAlphanumeric,
  isAsciiPunctuation,
  isCmarkSpace,
} from '../chars.ts';
import type { AutolinkTransformation, ExtAutolinkOptions } from '../options.ts';
import type { Run } from '../Run.ts';
import { matchedText, type MatchingContext, type Trigger } from '../Trigger.ts';
import { writeKeepingBackticks } from './codeSpan.ts';
import { encodeCharacterReferences, hasCharacterReference } from './inline.ts';
import { closeBracketsBefore } from './link.ts';

type Options = Readonly<Required<ExtAutolinkOptions>>;

/** A place where an autolink can start. */
interface Candidate {
  /** Start of the link: its scheme or `www.` */
  readonly start: number;
  /** Start of the domain: after `://`, or `www.` itself */
  readonly domain: number;
  /** A URL autolink, which has a scheme, or a www autolink */
  readonly url: boolean;
}

/** Whether cmark-gfm looks for extended autolinks in this context at all. */
function autolinksAllowed(run: Run, opts: Options): boolean {
  return run.context.inLink !== true && (run.context.inImage !== true || opts.inImage);
}

// ---------------------------------------------------------------------------
// The domain

/**
 * What check_domain() of cmark-gfm finds in the domain of a candidate.
 */
interface DomainCheck {
  readonly accepted: boolean;
  /** Where the check stopped: at the first character it does not take, or the end of the input */
  readonly end: number;
  /**
   * The domain is rejected, but escaping a backslash in it would end the
   * domain before the underscores that reject it: the escapes of the text
   * would make a link.
   */
  readonly escapeWouldLink: boolean;
}

const MAX_DOTS_WITH_UNDERSCORES = 10;

/** ASCII that check_domain() takes as a host character: neither space nor punctuation. */
function isAsciiHostCharacter(c: number): boolean {
  return c < 0x80 && !isAsciiPunctuation(c) && !isCmarkSpace(c) && c !== FF;
}

/**
 * check_domain() of cmark-gfm. The domain makes a link unless an underscore
 * is in one of its last two segments, and a www domain needs a dot.
 *
 * Quirks it keeps: the first character is not looked at (the caller checks
 * it) and neither is the last character of the paragraph, which ends at
 * `paragraphEnd`. A backslash is skipped and the character after it counts.
 * cmark-gfm looks at bytes of UTF-8, so a non-ASCII character ends the domain.
 * More than ten dots allow underscores, which avoids quadratic time.
 */
function checkDomain(
  input: string,
  from: number,
  paragraphEnd: number,
  allowShort: boolean,
): DomainCheck {
  let dots = 0;
  let underscoresBefore = 0;
  let underscores = 0;
  let escapeWouldLink = false;
  const accepts = () => (allowShort || dots > 0)
    && (dots > MAX_DOTS_WITH_UNDERSCORES || (underscoresBefore === 0 && underscores === 0));
  if (input.charCodeAt(from) >= 0x80) {
    return { accepted: allowShort, end: from + 1, escapeWouldLink };
  }
  const last = Math.min(paragraphEnd - 1, input.length);
  let i = from + 1;
  for (; i < last; i++) {
    let c = input.charCodeAt(i);
    if (c === BACKSLASH && i < paragraphEnd - 2 && i + 1 < input.length) {
      // `\\` would end the domain here
      const escaped = isAsciiPunctuation(input.charCodeAt(i + 1));
      escapeWouldLink = escapeWouldLink || (escaped && accepts());
      i++;
      c = input.charCodeAt(i);
    }
    if (c === UNDERSCORE) {
      underscores++;
    } else if (c === DOT) {
      underscoresBefore = underscores;
      underscores = 0;
      dots++;
    } else if (!isAsciiHostCharacter(c) && c !== HYPHEN) {
      break;
    }
  }
  return { accepted: accepts(), end: i, escapeWouldLink };
}

/**
 * Whether the paragraph can end at `index`, which is the end of the input or
 * whitespace: only whitespace follows up to a blank line, or up to the end of
 * the input. That end is the end of the paragraph if the input is isolated,
 * otherwise it may be.
 */
function paragraphEndsAt(run: Run, index: number): 'no' | 'maybe' | 'yes' {
  const { input } = run;
  let lineEndings = 0;
  for (let i = index; i < input.length; i++) {
    const c = input.charCodeAt(i);
    if (c === LF || (c === CR && input.charCodeAt(i + 1) !== LF)) {
      lineEndings++;
      if (lineEndings === 2) {
        return 'yes';
      }
    } else if (c !== SPACE && c !== TAB && c !== CR) {
      return 'no';
    }
  }
  return run.isolated ? 'yes' : 'maybe';
}

/**
 * Whether the domain characters from `start` to `end` read as themselves in
 * text: no backslash escape, and no underscore run that could be an emphasis
 * delimiter. A run between two alphanumerics cannot be one.
 */
function isSafeAsText(input: string, start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    const c = input.charCodeAt(i);
    if (c === BACKSLASH && isAsciiPunctuation(input.charCodeAt(i + 1))) {
      return false;
    }
    if (c === UNDERSCORE) {
      let j = i + 1;
      while (input.charCodeAt(j) === UNDERSCORE) {
        j++;
      }
      const intraword = isAsciiAlphanumeric(input.charCodeAt(i - 1))
        && isAsciiAlphanumeric(input.charCodeAt(j));
      if (!intraword) {
        return false;
      }
      i = j;
    }
  }
  return true;
}

/**
 * How the candidate is written: as a link, as text, or as text whose start
 * is broken, so that no reading of the output can make it a link.
 */
type Verdict = 'link' | 'text' | 'broken';

const textVerdict = (escapeWouldLink: boolean): Verdict => (escapeWouldLink ? 'broken' : 'text');

/**
 * Whether the candidate makes a link. cmark-gfm does not look at the last
 * character of the paragraph. When the domain runs up to where the input
 * may end the paragraph, the output has to work both if it does and if
 * the paragraph goes on: the two readings differ only when that character
 * is `_` or `.`.
 */
function decide(run: Run, candidate: Candidate): Verdict {
  const { input } = run;
  const goesOn = checkDomain(input, candidate.domain, Infinity, candidate.url);
  const { end } = goesOn;
  const atEnd = end === input.length || isCmarkSpace(input.charCodeAt(end))
    ? paragraphEndsAt(run, end)
    : 'no';
  if (atEnd === 'no') {
    return goesOn.accepted ? 'link' : textVerdict(goesOn.escapeWouldLink);
  }
  const ends = checkDomain(input, candidate.domain, end, candidate.url);
  if (atEnd === 'yes') {
    return ends.accepted ? 'link' : textVerdict(ends.escapeWouldLink);
  }
  if (ends.accepted === goesOn.accepted) {
    return ends.accepted ? 'link' : textVerdict(ends.escapeWouldLink || goesOn.escapeWouldLink);
  }
  if (ends.accepted) {
    // The last character is `_`, which goes after the link. Escaped, it ends
    // the link the same way whether the paragraph goes on or not.
    return 'link';
  }
  // The last character is `.` and the link stays as it is. A paragraph that
  // ends there takes it as text.
  return isSafeAsText(input, candidate.start, end) ? 'link' : 'broken';
}

// ---------------------------------------------------------------------------
// The link and its trail

/** A link that stays a link, split where it ends in the input. */
interface Link extends Candidate {
  /** End of the link */
  readonly end: number;
  /** End of what cmark-gfm takes into the link: the next whitespace */
  readonly rangeEnd: number;
  /** What follows the link up to `rangeEnd`, which has to stay out of it */
  readonly trail: string;
  /**
   * The trail starts with `;` and the link ends like an entity reference
   * without it, which cmark-gfm would take out of the link with the `;`.
   */
  readonly wouldConfuseEntity: boolean;
  /** `rangeEnd` is the end of the input */
  readonly atInputEnd: boolean;
}

const TRAILING_PUNCTUATION = '?!.,:*_~\'";)';
const LEFT_PAREN = 0x28;
const RIGHT_PAREN = 0x29;
const SEMICOLON = 0x3b;
const AMPERSAND = 0x26;

// Ranges of text the triggers skip in one input are often nested: remember
// the last one, so that each character is looked at once.
let lastRange = { input: '', from: 0, to: -1 };

function nextWhitespace(input: string, from: number): number {
  if (lastRange.input === input && from >= lastRange.from && from <= lastRange.to) {
    return lastRange.to;
  }
  let to = from;
  while (to < input.length && !isCmarkSpace(input.charCodeAt(to))) {
    to++;
  }
  lastRange = { input, from, to };
  return to;
}

/**
 * End of the link without the trailing punctuation that cmark-gfm leaves
 * out of it, autolink_delim(). A `)` stays in the link while the link has
 * a `(` for it.
 */
function trailingPunctuationStart(input: string, start: number, end: number): number {
  let linkEnd = end;
  while (linkEnd > start && TRAILING_PUNCTUATION.includes(input.charAt(linkEnd - 1))) {
    linkEnd--;
  }
  if (linkEnd === end) {
    return end;
  }
  let open = 0;
  let close = 0;
  for (let i = start; i < end; i++) {
    const c = input.charCodeAt(i);
    if (c === LEFT_PAREN) {
      open++;
    } else if (c === RIGHT_PAREN) {
      close++;
      if (i >= linkEnd && close <= open) {
        linkEnd = i + 1;
      }
    }
  }
  return linkEnd;
}

/** Whether the text up to `end` ends with `&` and letters, an entity reference without `;`. */
function endsLikeEntityName(input: string, start: number, end: number): boolean {
  let i = end;
  while (i > start && isAsciiAlpha(input.charCodeAt(i - 1))) {
    i--;
  }
  return i < end && i > start && input.charCodeAt(i - 1) === AMPERSAND;
}

/**
 * Split the link from its trail. The link ends at `<`, and here also at `>`:
 * an input with `>` is more likely text around a link than a link with `>`.
 */
function splitLink(input: string, candidate: Candidate): Link {
  const rangeEnd = nextWhitespace(input, candidate.domain);
  let end = candidate.domain;
  while (end < rangeEnd && input.charAt(end) !== '<' && input.charAt(end) !== '>') {
    end++;
  }
  end = trailingPunctuationStart(input, candidate.start, end);
  const trail = input.slice(end, rangeEnd);
  return {
    start: candidate.start,
    domain: candidate.domain,
    url: candidate.url,
    end,
    rangeEnd,
    trail,
    wouldConfuseEntity: trail.charCodeAt(0) === SEMICOLON
      && endsLikeEntityName(input, candidate.start, end),
    atInputEnd: rangeEnd === input.length,
  };
}

const ESCAPED_IN_TRAIL = /[_*<>[\]]/;

/**
 * Whether the trail would need an escape as text, as 0.2 decides it: then
 * it cannot stay as it is. A tilde at the end of the input would join one
 * outside it.
 */
function trailNeedsEscape(run: Run, link: Link): boolean {
  const { trail } = link;
  if (ESCAPED_IN_TRAIL.test(trail) || hasCharacterReference(trail)) {
    return true;
  }
  const strikethrough = run.options.strikethrough;
  if (strikethrough === null) {
    return false;
  }
  const tildes = /~+/g;
  for (let m = tildes.exec(trail); m !== null; m = tildes.exec(trail)) {
    const atEnd = link.atInputEnd && m.index + m[0].length === trail.length;
    if (!strikethrough.optimizeForDoubleTilde || atEnd || m[0].length === 2) {
      return true;
    }
  }
  return false;
}

// Trailing punctuation that cmark-gfm leaves out of the link and that needs
// no escape in text
const RAW_IN_ENCODED_TRAIL = '?!.,:"\'';

function entityReference(c: string): string | null {
  const name = ALPHA_ENTITY_REFERENCES[c];
  return name === undefined ? null : `&${name};`;
}

/**
 * A character of the trail for `entityEncodedTrail()`. A `)` stays raw before
 * `<` or `>`, where cmark-gfm leaves it out of the link. After them nothing
 * ends the link, so parentheses are encoded too.
 */
function encodeTrailCharacter(
  c: string,
  first: boolean,
  afterAngle: boolean,
  link: Link,
): string | null {
  if (c === ';' && first) {
    return link.wouldConfuseEntity ? '&semi;' : c;
  }
  if ((c === '(' || c === ')') && !afterAngle) {
    return c;
  }
  return RAW_IN_ENCODED_TRAIL.includes(c) ? c : entityReference(c);
}

/**
 * The trail with its characters as entity references, which cmark-gfm leaves
 * out of the link. `null` if a character has none.
 */
function entityEncodedTrail(link: Link): string | null {
  const { trail } = link;
  if (/[~a-z\d]/i.test(trail)) {
    return null;
  }
  const angle = trail.search(/[<>]/);
  let out = '';
  for (let i = 0; i < trail.length; i++) {
    const enc = encodeTrailCharacter(trail.charAt(i), i === 0, angle >= 0 && i > angle, link);
    if (enc === null) {
      return null;
    }
    out += enc;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Output

// eslint-disable-next-line no-control-regex
const FORBIDDEN_IN_COMMONMARK_AUTOLINK = /[\x00-\x1f\x7f<>\s]/;

/**
 * Write output that covers the input up to `end`. A pipe in a table cell is
 * escaped: cmark-gfm splits the cells before it parses the links.
 */
function emit(run: Run, m: MatchingContext, out: string, end: number): string {
  run.consume(m, end);
  const text = run.options.table && run.context.inTable ? out.replace(/\|/g, '\\|') : out;
  if (run.isolated && text.includes('`')) {
    writeKeepingBackticks(run, text, m.index);
    return '';
  }
  return text;
}

/**
 * Write output that starts with the link as cmark-gfm finds it, which it does
 * not after an unclosed `[`.
 */
function emitLink(run: Run, m: MatchingContext, out: string, end: number): string {
  closeBracketsBefore(run, m.index);
  return emit(run, m, out, end);
}

/** The link followed by `after`. The match starts at the link, or at `:` after the scheme. */
function withAfter(run: Run, m: MatchingContext, link: Link, after: string): string {
  return run.input.slice(m.index, link.end) + after;
}

/**
 * The link as a CommonMark autolink, which ends where it says. The trail is
 * scanned as text.
 */
function asCommonMarkAutolink(run: Run, m: MatchingContext, link: Link): string | null {
  let before = '';
  if (link.url) {
    // A literal backslash before the inserted `<` would escape it.
    const backslash = run.input.charCodeAt(link.start - 1) === BACKSLASH;
    if (!run.retract(backslash ? link.start - 1 : link.start)) {
      return null;
    }
    before = backslash ? '\\\\' : '';
  }
  const scheme = link.url ? '' : 'http://';
  const text = encodeCharacterReferences(run.input.slice(link.start, link.end));
  return emit(run, m, `${before}<${scheme}${text}>`, link.end);
}

function breakAfter(run: Run, m: MatchingContext, link: Link, opts: Options): string {
  return emitLink(run, m, withAfter(run, m, link, opts.breaker), link.end);
}

/**
 * A breaker after `www` or `://`, so that no link starts. The rest is scanned
 * as text. After `www.` it would be late: cmark-gfm looks for that in the raw
 * text and links `www` alone.
 */
function breakUp(run: Run, m: MatchingContext, candidate: Candidate, opts: Options): string {
  const startEnd = candidate.url ? candidate.domain : candidate.start + 3;
  return emit(run, m, run.input.slice(m.index, startEnd) + opts.breaker, startEnd);
}

function canBeCommonMarkAutolink(run: Run, link: Link, opts: Options): boolean {
  return (link.url || opts.allowAddHttpScheme)
    && !FORBIDDEN_IN_COMMONMARK_AUTOLINK.test(run.input.slice(link.start, link.end));
}

type Transformation = (run: Run, m: MatchingContext, link: Link, opts: Options) => string | null;

/** The transformations of a link whose trail cannot stay, `null` where one does not work. */
const TRANSFORMATIONS: Readonly<Record<AutolinkTransformation, Transformation>> = {
  keep: () => null,
  entities(run, m, link) {
    const encoded = entityEncodedTrail(link);
    if (encoded === null) {
      return null;
    }
    return emitLink(run, m, withAfter(run, m, link, encoded), link.rangeEnd);
  },
  commonmark: (run, m, link, opts) => (canBeCommonMarkAutolink(run, link, opts)
    ? asCommonMarkAutolink(run, m, link)
    : null),
  breakup: breakUp,
  breakafter: breakAfter,
};

/**
 * Write a link. It stays as it is if its trail needs no escape, otherwise
 * the first transformation allowed that works ends it.
 */
function writeLink(run: Run, m: MatchingContext, candidate: Candidate, opts: Options): string {
  if (candidate.url ? opts.breakUrl : opts.breakWww) {
    return breakUp(run, m, candidate, opts);
  }
  const link = splitLink(run.input, candidate);
  if (!link.wouldConfuseEntity && !trailNeedsEscape(run, link)) {
    return emitLink(run, m, run.input.slice(m.index, link.rangeEnd), link.rangeEnd);
  }
  for (const name of opts.allowedTransformations) {
    const out = TRANSFORMATIONS[name](run, m, link, opts);
    if (out !== null) {
      return out;
    }
  }
  return breakAfter(run, m, link, opts);
}

function autolink(run: Run, m: MatchingContext, candidate: Candidate, opts: Options): string {
  switch (decide(run, candidate)) {
    case 'link':
      return writeLink(run, m, candidate, opts);
    case 'broken':
      // `www.` and `:` as text, but no autolink can start with an entity reference
      return candidate.url ? '&colon;' : 'www&period;';
    case 'text':
      return matchedText(m);
  }
}

// ---------------------------------------------------------------------------
// Triggers

const MAX_SCHEME_LENGTH = 5;
const SCHEME = /^(?:https?|ftp)$/i;
const HOST_CHARACTER = new RegExp(`[^${CMARK_UNICODE.space}${CMARK_UNICODE.punct}]`, 'y');

/**
 * Start of the scheme before `:`, -1 if there is none. cmark-gfm takes all
 * ASCII letters before `:` for the scheme, whatever comes before them.
 */
function schemeStart(input: string, colon: number): number {
  const limit = Math.max(0, colon - MAX_SCHEME_LENGTH - 1);
  let start = colon;
  while (start > limit && isAsciiAlpha(input.charCodeAt(start - 1))) {
    start--;
  }
  return SCHEME.test(input.slice(start, colon)) ? start : -1;
}

/** sd_autolink_issafe(): a URL needs a host character after `://`. */
function isHostCharacterAt(input: string, index: number): boolean {
  HOST_CHARACTER.lastIndex = index;
  return HOST_CHARACTER.test(input);
}

/**
 * A URL autolink, found at `:` of its scheme `http://`, `https://` or
 * `ftp://`, in any case.
 */
export const urlAutolink: Trigger = {
  pattern: /:(?=\/\/)/,
  first: ':',
  recognize(this: Run, m: MatchingContext): string {
    const opts = this.options.extAutolink;
    const colon = m.index;
    const start = schemeStart(this.input, colon);
    const domain = colon + 3;
    if (opts === null
      || start < 0
      || !isHostCharacterAt(this.input, domain)
      || !autolinksAllowed(this, opts)) {
      return ':';
    }
    return autolink(this, m, { start, domain, url: true }, opts);
  },
};

// The characters a www autolink can follow, besides whitespace
const BEFORE_WWW = '*_~(';

/**
 * A www autolink. It can start the input or follow whitespace, `*`, `_`,
 * `~` or `(`.
 */
export const wwwAutolink: Trigger = {
  pattern: /www\./,
  first: 'w',
  recognize(this: Run, m: MatchingContext): string {
    const opts = this.options.extAutolink;
    const start = m.index;
    const allowedBefore = start === 0
      || isCmarkSpace(this.input.charCodeAt(start - 1))
      || BEFORE_WWW.includes(this.input.charAt(start - 1));
    if (opts === null || !allowedBefore || !autolinksAllowed(this, opts)) {
      return matchedText(m);
    }
    return autolink(this, m, { start, domain: start, url: false }, opts);
  },
};
