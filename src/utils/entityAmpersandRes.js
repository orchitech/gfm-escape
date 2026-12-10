// The spec allows 1-7 decimal and 1-6 hexadecimal digits in numeric character
// references, cmark-gfm accepts up to 8 of either. Escaping more is harmless.
export const entityAmpersandReStr = '&(?=[a-zA-Z][a-zA-Z\\d]*;|#\\d{1,8};|#[xX][\\da-fA-F]{1,8};)';
export const entityAmpersandRe = new RegExp(entityAmpersandReStr);
export const entityAmpersandsRe = new RegExp(entityAmpersandReStr, 'g');
