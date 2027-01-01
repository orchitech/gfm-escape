import { defineConfig, type UserConfig } from 'tsdown';

// ESM and CJS for Node 18 and bundlers, ES2015 like the source.
const shared: UserConfig = {
  platform: 'neutral',
  target: 'es2015',
  tsconfig: 'src/tsconfig.json',
  fixedExtension: true,
  dts: true,
  publint: { level: 'suggestion', strict: true },
  attw: { profile: 'node16', level: 'error' },
  failOnWarn: true,
};

// The CJS build exports the class itself: `require('gfm-escape')` is
// GfmEscape, with createEscaper() as its member. tsdown writes
// `module.exports = …` only for an entry with nothing but a default export,
// so ESM, which exports createEscaper() by name, has an entry of its own.
export default defineConfig([
  { ...shared, entry: { 'gfm-escape': 'src/index.ts' }, format: 'esm' },
  { ...shared, entry: { 'gfm-escape': 'src/GfmEscape.ts' }, format: 'cjs' },
]);
