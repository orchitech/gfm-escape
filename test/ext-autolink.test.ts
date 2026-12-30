import GfmEscape from './gfmEscape.ts';
import { describeEscapeBehavior } from './behavior/describeEscapeBehavior.ts';

const mdEscaper = new GfmEscape({
  strikethrough: { optimizeForDoubleTilde: true },
  extAutolink: true,
});

describeEscapeBehavior('ext autolink parenthesis matching', mdEscaper, [
  ['http://www.pokemon.com/Pikachu_(Electric)*', 'http://www.pokemon.com/Pikachu_(Electric)&ast;'],
  ['http://www.pokemon.com/Pikachu_((Electric)*', 'http://www.pokemon.com/Pikachu_((Electric)&ast;'],
  ['http://www.pokemon.com/Pikachu_(Electric))*', 'http://www.pokemon.com/Pikachu_(Electric))&ast;'],
  ['http://www.pokemon.com/Pikachu_((Electric))*', 'http://www.pokemon.com/Pikachu_((Electric))&ast;'],
]);

describeEscapeBehavior('ext web autolink trailing punct', mdEscaper, [
  ['www.pokemon.com/Pikachu_((Electric))*<(', 'www.pokemon.com/Pikachu_((Electric))&ast;&lt;&lpar;'],
  ['www.pokemon.com/Pikachu_((Electric))*<~', 'www.pokemon.com/Pikachu_((Electric))<!-- -->\\*\\<\\~'],
  ['www.example.com...', 'www.example.com...'],
  ['*www.example.com@www.example.com*', '\\*www.example.com@www.example.com&ast;'],
  ['www.example.org,_x', 'www.example.org,_x'],
  ['www.example.org/~ ', 'www.example.org/~ '],
  ['www.example.org/~.', 'www.example.org/~.'],
  ['www.example.org/~~.', 'www.example.org/<!-- -->\\~~.'],
  ['www.example.org/~~~.', 'www.example.org/~~~.'],
  ['www.example.org/~', 'www.example.org/<!-- -->\\~'],
  ['www.example.org/&noop;.', 'www.example.org/&noop&semi;.'],
  ['www.example.org/,*.', 'www.example.org/,&ast;.'],
  ['https://orchi.tech/xxx<x', '<https://orchi.tech/xxx>\\<x'],
  ['https://orchi.tech/_x_<https://orchi.tech/_x_', '<https://orchi.tech/_x>\\_\\<https://orchi.tech/_x&lowbar;'],
  ['www.c.cc<www.c.cc<www.c.cc<www.c.cc<', 'www.c.cc<!-- -->\\<www.c.cc\\<www.c.cc\\<www.c.cc\\<'],
  ['<www.orchitech.cz>,<www.orchitech.cz>', '\\<www.orchitech.cz\\>,\\<www.orchitech.cz\\>'],
  ['<www.orchitech.cz>,<www.orchitech.cz><www.orchitech.cz>', '\\<www.orchitech.cz\\>,\\<www.orchitech.cz\\>\\<www.orchitech.cz\\>'],
  ['<https://orchi.tech>,<https://orchi.tech><https://orchi.tech>', '\\<<https://orchi.tech>\\>,\\<<https://orchi.tech>\\>\\<https://orchi.tech&gt;'],
  ['<(https://www.orchitech.cz)>,<https://www.orchitech.cz><https://www.orchitech.cz>', '\\<(<https://www.orchitech.cz>)\\>,\\<<https://www.orchitech.cz>\\>\\<https://www.orchitech.cz&gt;'],
  ['https://orchi.tech/news&ast;x*~ ok', '<https://orchi.tech/news&amp;ast;x>\\*~ ok'],
]);

describeEscapeBehavior('ext web autolink with chars before', mdEscaper, [
  ['~~www.example.org/~~.', '\\~~www.example.org/<!-- -->\\~~.'],
  ['_https://orchi.tech...*', '\\_https://orchi.tech...&ast;'],
  ['_www.example.org/a_(, cool', '\\_www.example.org/a_(, cool'],
  ['a_https://orchi.tech/_cool_/_', 'a\\_https://orchi.tech/_cool_/&lowbar;'],
  ['a_http://orchi.tech/_cool_/_', 'a\\_http://orchi.tech/_cool_/&lowbar;'],
  ['a_www.orchi.tech/_cool_/_', 'a\\_www.orchi.tech/_cool_/&lowbar;'],
  ['a_www.or_chi.tech/_cool_/_', 'a\\_www.or_chi.tech/\\_cool\\_/\\_'],
  ['Visit www.example.com/_x_ today', 'Visit www.example.com/_x&lowbar; today'],
  ['Visit\twww.example.com today', 'Visit\twww.example.com today'],
  ['Visit\nwww.example.com today', 'Visit\nwww.example.com today'],
  // cmark-gfm takes only space, tab, CR and LF for whitespace, see cmark_gfm-002
  ['Visit\u00a0www.example.com/_x_ today', 'Visit\u00a0www.example.com/\\_x\\_ today'],
  ['Visit\fwww.example.com/_x_ today', 'Visit\fwww.example.com/\\_x\\_ today'],
]);

// The domain ends at any character cmark-gfm considers punctuation. A domain with
// an underscore in one of its last two segments does not form an autolink.
describeEscapeBehavior('ext web autolink domain end', mdEscaper, [
  ['www.x_y.z$w.v/**a**b', 'www.x_y.z$w.v/\\*\\*a\\*\\*b'],
  ['www.x_y.z+w.v/**a**b', 'www.x_y.z+w.v/\\*\\*a\\*\\*b'],
  ['www.x_y.z=w.v/**a**b', 'www.x_y.z=w.v/\\*\\*a\\*\\*b'],
  ['www.x_y.z^w.v/**a**b', 'www.x_y.z^w.v/\\*\\*a\\*\\*b'],
  ['www.x_y.z|w.v/**a**b', 'www.x_y.z|w.v/\\*\\*a\\*\\*b'],
  ['www.x_y.z~w.v/**a**b', 'www.x_y.z~w.v/\\*\\*a\\*\\*b'],
  ['www.x_y.z`w.v/**a**b', 'www.x_y.z\\`w.v/\\*\\*a\\*\\*b'],
  ['https://x_y.z$w.v/**a**b', 'https://x_y.z$w.v/\\*\\*a\\*\\*b'],
  ['www.example.com$/**a**b', 'www.example.com$/**a**b'],
]);

// The underscore check applies to the whole domain, not to a shorter prefix of it.
describeEscapeBehavior('ext web autolink domain underscores', mdEscaper, [
  ['www.a.x_y.z/**a**b', 'www.a.x_y.z/\\*\\*a\\*\\*b'],
  ['www.a.b.c_d/**a**b', 'www.a.b.c_d/\\*\\*a\\*\\*b'],
  ['https://a.x_y.z/**a**b', 'https://a.x_y.z/\\*\\*a\\*\\*b'],
  ['www.a.b_c.d.e/**a**b', 'www.a.b_c.d.e/**a**b'],
  ['www.a_b.c./**a**b', 'www.a_b.c./**a**b'],
  ['www.example.com./**a**b', 'www.example.com./**a**b'],
]);

describeEscapeBehavior('ext email autolink matching and escaping', mdEscaper, [
  ['_zdepa@pepa.cz*', '\\_zdepa@pepa.cz\\*'],
  ['pe_pa@pe_pa.cz@pe_pa.cz*', 'pe_pa@pe_pa.cz@pe_pa.cz\\*'],
  ['pepa@www.example.org,_x', 'pepa@www.example.org,\\_x'],
  ['@www.example.com/_', '@www.example.com/\\_'],
  ['xxx.www.example.com/_,x_', 'xxx.www.example.com/\\_,x\\_'], // regularly no autolink
  ['.http://example.org/,_x', '.http://example.org/,_x'], // see gfm_cmark-001
  [' .www.example.com/_,x_', ' .www.example.com/\\_,x\\_'],
]);

// cmark-gfm looks for emails only in the text left after inline parsing, so
// a www or URL autolink inside an email-like text wins
describeEscapeBehavior('ext email autolink containing a www autolink', mdEscaper, [
  ['a_www.b.cz@c.cz*', 'a\\_www.b.cz@c.cz&ast;'],
  ['user_www.example.com@example.org*', 'user\\_www.example.com@example.org&ast;'],
  ['a_www.b.cz@c.cz, *x*', 'a\\_www.b.cz@c.cz, \\*x\\*'],
]);

// cmark-gfm checks a www domain from "www." on: the dot after "www" is enough
// and any character may follow
describeEscapeBehavior('ext www autolink with any domain start', mdEscaper, [
  ['www._x.y.z', 'www._x.y.z'],
  ['www.-x.com*', 'www.-x.com&ast;'],
  ['www..x*', 'www..x&ast;'],
  ['www.*x', 'www.*x'],
  ['a_www.:x*', 'a\\_www.:x&ast;'],
  ['a_www.@_a', 'a\\_www.@_a'],
  ['www.>', 'www.&gt;'],
  ['www.>b', 'www<!-- -->.\\>b'],
  ['*www.<b', '\\*www<!-- -->.\\<b'],
]);

// cmark-gfm requires a domain character right after the URL scheme
describeEscapeBehavior('ext url autolink without a domain', mdEscaper, [
  ['https://*.a.cz and https://*.b.cz', 'https://\\*.a.cz and https://\\*.b.cz'],
  ['http://\\:', 'http://\\\\:'],
  ['a@x.cz.http://\\:', 'a@x.cz.http://\\\\:'],
  ['http://é', 'http://é'],
  ['http://*www.:x*', 'http://\\*www.:x&ast;'],
]);

// cmark-gfm finds a www autolink by "www." in the raw text, so a breaker after
// the dot leaves a link to http://www
describeEscapeBehavior('ext autolinks broken', new GfmEscape({
  extAutolink: { breakUrl: true, breakWww: true },
}), [
  ['www.example.org', 'www<!-- -->.example.org'],
  ['see www.example.org/a_b.', 'see www<!-- -->.example.org/a_b.'],
  ['*www.example.org,*', '\\*www<!-- -->.example.org,\\*'],
  ['www.www.example.org', 'www<!-- -->.www.example.org'],
  ['https://example.org', 'https://<!-- -->example.org'],
  ['https://www.example.org', 'https://<!-- -->www.example.org'],
]);

describeEscapeBehavior('ext autolinks broken with a tag', new GfmEscape({
  extAutolink: { breakWww: true, breaker: '<span></span>' },
}), [
  ['www.example.org', 'www<span></span>.example.org'],
  ['www.example.org https://example.org', 'www<span></span>.example.org https://example.org'],
]);

describeEscapeBehavior('ext autolinks broken when their trail needs an escape', new GfmEscape({
  extAutolink: { allowedTransformations: ['breakup'] },
}), [
  ['*www.example.org,*', '\\*www<!-- -->.example.org,\\*'],
  ['*https://example.org,*', '\\*https://<!-- -->example.org,\\*'],
  ['www.example.org', 'www.example.org'],
]);
