// ASCII control characters, space, `<` and `>` are not allowed in URIs, see
// https://spec.commonmark.org/0.31.2/#absolute-uri and
// https://spec.commonmark.org/0.31.2/#link-destination
// Other whitespace is percent-encoded as well.
// eslint-disable-next-line no-control-regex
export default /[\x00-\x1f\x7f<>\s]/;
