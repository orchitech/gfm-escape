import escapableBackslashReStr from '../utils/escapableBackslashReStr';

const LINK_DESTINATION_SPECIALS_RE = new RegExp(`[()<>]|${escapableBackslashReStr}`);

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
