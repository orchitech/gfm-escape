// The ES module entry. The CommonJS build is made from GfmEscape.ts, as
// `require('gfm-escape')` gives the class: it has createEscaper() and the
// types as its members.
export { default } from './GfmEscape.ts';
export {
  createEscaper,
  type EscapeContext,
  type EscapeOptions,
  type Escaper,
  type Image,
  type Link,
} from './createEscaper.ts';
