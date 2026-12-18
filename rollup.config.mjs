import { createRequire } from 'module';
import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';

const pkg = createRequire(import.meta.url)('./package.json');

export default [
  {
    input: 'src/GfmEscape.js',
    external: ['union-replacer'],
    plugins: [
      resolve(),
      commonjs(),
    ],
    output: [
      { file: pkg.main, format: 'cjs', exports: 'default' },
      { file: pkg.module, format: 'es' },
      {
        file: pkg.browser,
        name: 'GfmEscape',
        format: 'umd',
        exports: 'default',
        globals: { 'union-replacer': 'UnionReplacer' },
      },
    ],
  },
];
