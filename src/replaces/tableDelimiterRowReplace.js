import mergeOpts from '../utils/mergeOpts';

const defaultOpts = true;

const TABLE_DELIMITER_ROW_RE = (() => {
  // No two SP may meet: a failing match would try to split a long run of
  // spaces between them in every possible way, which takes quadratic time.
  const SP = '[ \\t]*';
  const CELL = ':?-+:?';
  const P = '[|]';
  // a delimiter row has a pipe, either leading or after the first cell
  const HAS_PIPE = `(?=[ \\t:-]*${P})`;
  const ROW = `${SP}(?:${P}${SP})?${CELL}${SP}(?:${P}${SP}${CELL}${SP})*(?:${P}${SP})?`;
  return new RegExp(`^${HAS_PIPE}${ROW}$`);
})();

// A delimiter row can also be a bullet list item, e.g. `- | -`.
const LIST_MARKER_RE = /^([ \t]*)-(?=[ \t])/;

function processTableDelimiterRow({ match: [delimiterRow] }) {
  return delimiterRow
    .replace(/\|/g, '\\|')
    .replace(LIST_MARKER_RE, '$1\\-');
}

/**
 * Escape table delimiter row.
 */
export default function tableDelimiterRowReplace() {
  if (!mergeOpts(this.opts, 'table', defaultOpts)) {
    return;
  }
  this.replaces.push([TABLE_DELIMITER_ROW_RE, processTableDelimiterRow, true]);
}
