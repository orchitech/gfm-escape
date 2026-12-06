/**
 * A backslash that would escape the following ASCII punctuation character,
 * or that is at the end, where the caller's delimiter follows.
 * @see https://spec.commonmark.org/0.31.2/#backslash-escapes
 */
export default '\\\\(?=[-!"#$%&\'()*+,./:;<=>?@\\[\\\\\\]^_`{|}~]|$)';
