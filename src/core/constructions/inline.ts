/**
 * Inline constructions decided at the trigger: backslash escapes, entity and
 * numeric character references, link brackets, `<` of autolinks and raw HTML,
 * and `>`, which 0.2 escapes anywhere for block quotes.
 */
import { matchedText, type Trigger } from '../Trigger.ts';

/**
 * A backslash before ASCII punctuation would escape it, before a line ending
 * it would make a hard line break. At the end of the input it would escape
 * what the caller puts after it.
 * https://spec.commonmark.org/0.31.2/#backslash-escapes
 */
export const backslash: Trigger = {
  pattern: /\\(?=[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~\r\n]|$)/,
  first: '\\\\',
  recognize: () => '\\\\',
};

/**
 * cmark-gfm accepts up to 8 digits in numeric references, the spec 7 decimal
 * and 6 hexadecimal ones. Escaping more is harmless.
 * https://spec.commonmark.org/0.31.2/#entity-and-numeric-character-references
 */
export const characterReference: Trigger = {
  pattern: /&(?=[a-z][a-z\d]*;|#\d{1,8};|#x[\da-f]{1,8};)/i,
  first: '&',
  recognize: () => '\\&',
};

/**
 * Link brackets, `<` and `>`.
 * https://spec.commonmark.org/0.31.2/#links
 * https://spec.commonmark.org/0.31.2/#autolinks
 * https://spec.commonmark.org/0.31.2/#raw-html
 * https://spec.commonmark.org/0.31.2/#block-quotes
 */
export const inlineCharacter: Trigger = {
  pattern: /[[\]<>]/,
  first: '[\\]<>',
  recognize: (m) => `\\${matchedText(m)}`,
};
