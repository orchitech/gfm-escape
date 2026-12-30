import { defineConfig } from 'tsdown';

// ESM and CJS for Node 18 and bundlers, ES2015 like the source. The CJS
// build exports the class itself: `require('gfm-escape')` is GfmEscape.
export default defineConfig({
  entry: { 'gfm-escape': 'src/GfmEscape.ts' },
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2015',
  tsconfig: 'src/tsconfig.json',
  fixedExtension: true,
  dts: true,
  publint: { level: 'suggestion', strict: true },
  attw: { profile: 'node16', level: 'error' },
  failOnWarn: true,
});
