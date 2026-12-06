import { entityAmpersandReStr } from '../utils/entityAmpersandRes';
import escapableBackslashReStr from '../utils/escapableBackslashReStr';

const INLINE_RE = new RegExp([
  '[*_[\\]`<>]',
  escapableBackslashReStr,
  entityAmpersandReStr,
].join('|'));
// $1: hard line break marker
const HARD_LINE_BREAK_RE = /([ ]{2})$/;

/**
 * Escape inlines that are necessary to be escaped.
 */
export default function inlineReplace() {
  this.replaces.push([INLINE_RE, '\\$&']);
  this.replaces.push([HARD_LINE_BREAK_RE, '$1<!-- spaces -->']);
}
