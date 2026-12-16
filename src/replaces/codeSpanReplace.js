const longestBacktickString = (str) => {
  const m = str.match(/`+/g);
  return m
    ? m.reduce((longest, current) => (
      current.length > longest.length ? current : longest
    ), '')
    : '';
};

/**
 * A renderer turns each line ending in a code span into a space, see
 * https://spec.commonmark.org/0.31.2/#code-spans. Spaces render the same and
 * keep the next line from starting a block that ends the code span, such as
 * a list item, a block quote or a blank line.
 */
function replaceLineEndings(input) {
  if (input.indexOf('\n') < 0 && input.indexOf('\r') < 0) {
    return input;
  }
  return input.replace(/\r\n?|\n/g, ' ');
}

/**
 * A space must be added inside the delimiters when the contents start or end
 * with a backtick, or when they start and end with a space and are not all
 * spaces, as a renderer strips one space from each end then.
 */
const shouldAddSpace = (str) => {
  const first = str.charAt(0);
  const last = str.charAt(str.length - 1);
  return first === '`' || last === '`'
    || (first === ' ' && last === ' ' && /[^ ]/.test(str));
};

function scanDelimiters(input) {
  const x = this.metadata;
  x.extraBacktickString = longestBacktickString(input);
  x.extraSpace = shouldAddSpace(input) ? ' ' : '';
  return input;
}

function addDelimiterExtras(output) {
  const x = this.metadata;
  const before = x.extraBacktickString + x.extraSpace;
  const after = x.extraSpace + x.extraBacktickString;
  return `${before}${output}${after}`;
}

/**
 * Adjust leading and trailing code span part according to contets and
 * set metadata.
 */
export default function codeSpanReplace() {
  this.preprocessors.push(replaceLineEndings, scanDelimiters);
  this.postprocessors.unshift(addDelimiterExtras);
}
