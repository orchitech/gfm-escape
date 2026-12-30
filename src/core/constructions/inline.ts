/**
 * Inline constructions decided at the trigger: backslash escapes, entity and
 * numeric character references, `<` of autolinks and raw HTML, and `>`,
 * which 0.2 escapes anywhere for block quotes. Link brackets are in link.ts.
 */
import type { Run } from '../Run.ts';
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

// `&` that starts an entity or numeric character reference
/* eslint-disable regexp/use-ignore-case -- UnionReplacer takes only the source of a pattern */
const CHARACTER_REFERENCE = /&(?=[a-zA-Z][a-zA-Z\d]*;|#\d{1,8};|#[xX][\da-fA-F]{1,8};)/;
const CHARACTER_REFERENCES = new RegExp(CHARACTER_REFERENCE.source, 'g');
// `&` that would start one if the text after the input completed it
const UNFINISHED_CHARACTER_REFERENCE = /&(?=(?:[a-zA-Z][a-zA-Z\d]*|#(?:\d{0,8}|[xX][\da-fA-F]{0,8}))?$)/;
/* eslint-enable regexp/use-ignore-case */

/**
 * cmark-gfm accepts up to 8 digits in numeric references, the spec 7 decimal
 * and 6 hexadecimal ones. Escaping more is harmless.
 * https://spec.commonmark.org/0.31.2/#entity-and-numeric-character-references
 */
export const characterReference: Trigger = {
  pattern: CHARACTER_REFERENCE,
  first: '&',
  recognize: () => '\\&',
};

/** In a fragment the end of the input may be the middle of a character reference. */
export const unfinishedCharacterReference: Trigger = {
  pattern: UNFINISHED_CHARACTER_REFERENCE,
  first: '&',
  recognize(this: Run): string {
    return this.isolated ? '&' : '\\&';
  },
};

/** Whether the text has an `&` that starts an entity or numeric character reference. */
export function hasCharacterReference(text: string): boolean {
  return CHARACTER_REFERENCE.test(text);
}

/** The text with `&` of every character reference as `&amp;`, which keeps it literal. */
export function encodeCharacterReferences(text: string): string {
  return text.replace(CHARACTER_REFERENCES, '&amp;');
}

/**
 * `<` and `>`.
 * https://spec.commonmark.org/0.31.2/#autolinks
 * https://spec.commonmark.org/0.31.2/#raw-html
 * https://spec.commonmark.org/0.31.2/#block-quotes
 */
export const inlineCharacter: Trigger = {
  pattern: /[<>]/,
  first: '<>',
  recognize: (m) => `\\${matchedText(m)}`,
};
