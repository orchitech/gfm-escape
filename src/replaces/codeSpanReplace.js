const longestBacktickString = (str) => {
  const m = str.match(/`+/g);
  return m
    ? m.reduce((longest, current) => (
      current.length > longest.length ? current : longest
    ), '')
    : '';
};

const isSpace = (c) => c === ' ' || c === '\r' || c === '\n';

/**
 * A space must be added inside the delimiters when the contents start or end
 * with a backtick, or when they start and end with a space and are not all
 * spaces, as a renderer strips one space from each end then. Line endings
 * count as spaces, see https://spec.commonmark.org/0.31.2/#code-spans
 */
const shouldAddSpace = (str) => {
  const first = str.charAt(0);
  const last = str.charAt(str.length - 1);
  return first === '`' || last === '`'
    || (isSpace(first) && isSpace(last) && /[^ \r\n]/.test(str));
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
  this.preprocessors.push(scanDelimiters);
  this.postprocessors.unshift(addDelimiterExtras);
}
