// Character codes and classes used by the triggers.

export const LF = 0x0a;
export const CR = 0x0d;
export const SPACE = 0x20;
export const TAB = 0x09;
export const FF = 0x0c;
export const UNDERSCORE = 0x5f;
export const BACKSLASH = 0x5c;
export const DOT = 0x2e;
export const HYPHEN = 0x2d;

export function isAsciiAlpha(c: number): boolean {
  return (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a);
}

export function isAsciiAlphanumeric(c: number): boolean {
  return (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a);
}

/** ASCII punctuation, as cmark_ispunct() takes it. */
export function isAsciiPunctuation(c: number): boolean {
  return (c >= 0x21 && c <= 0x2f)
    || (c >= 0x3a && c <= 0x40)
    || (c >= 0x5b && c <= 0x60)
    || (c >= 0x7b && c <= 0x7e);
}

/** Space, tab, LF or CR: whitespace as cmark_isspace() takes it. */
export function isCmarkSpace(c: number): boolean {
  return c === SPACE || c === TAB || c === LF || c === CR;
}

/** Space, tab or form feed, the characters 0.2 takes as a word boundary. */
export function isInlineSpace(c: number): boolean {
  return c === SPACE || c === TAB || c === FF;
}

/** Escape every character with a backslash. */
export function escapeEach(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    out += `\\${s.charAt(i)}`;
  }
  return out;
}
