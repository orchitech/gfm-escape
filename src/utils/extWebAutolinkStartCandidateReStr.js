import autolinkedSchemeReStr from './autolinkedSchemeReStr';
import autolinkedWwwReStr from './autolinkedWwwReStr';

// a URL scheme needs a domain character after it, "www." is enough on its own
export default `(?:(?:${autolinkedSchemeReStr})[^\\s\x21-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]`
  + `|${autolinkedWwwReStr})`;
