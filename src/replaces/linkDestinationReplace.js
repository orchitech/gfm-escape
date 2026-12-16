import escapableBackslashReStr from '../utils/escapableBackslashReStr';
import linkForbiddenRe from '../utils/linkForbiddenRe';

// A backslash before a character that linkReplace percent-encodes is escaped
// too: `a\%20b` would escape the `%` and lose the backslash.
const LINK_DESTINATION_SPECIALS_RE = new RegExp(
  `[()<>]|${escapableBackslashReStr}|\\\\(?=${linkForbiddenRe.source})`,
);

function renderEmptyLinkDestination(output) {
  return output.length > 0 ? output : '<>';
}

/**
 * Escape parentheses, brackets and backslashes.
 */
export default function linkDestinationReplace() {
  this.replaces.push([LINK_DESTINATION_SPECIALS_RE, '\\$&']);
  this.postprocessors.unshift(renderEmptyLinkDestination);
}
