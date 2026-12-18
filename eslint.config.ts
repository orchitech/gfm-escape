import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import vitest from '@vitest/eslint-plugin';
import esX from 'eslint-plugin-es-x';
import { importX } from 'eslint-plugin-import-x';
import regexp from 'eslint-plugin-regexp';
import sonarjs from 'eslint-plugin-sonarjs';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Regex features newer than ES2015. TypeScript lowers syntax to the target,
// but not regexes: a lookbehind would break the whole bundle on load in an
// older engine. ES2015's own `u` and `y` flags and `RegExp#flags` stay allowed.
const ES2015_REGEXP_FEATURES = new Set(['no-regexp-u-flag', 'no-regexp-y-flag', 'no-regexp-prototype-flags']);
const regexpsAfterEs2015 = Object.fromEntries(
  Object.keys(esX.rules)
    .filter((name) => name.startsWith('no-regexp-') && !ES2015_REGEXP_FEATURES.has(name))
    .map((name) => [`es-x/${name}`, 'error']),
);

export default defineConfig(
  globalIgnores(['dist/', 'coverage/', 'tools/output/', '.work/', 'test/mytest*', 'test/browser/']),

  // The old engine and its tooling stay JavaScript until the new core replaces
  // them. They get the recommended rules only.
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [js.configs.recommended],
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { globals: globals.node, sourceType: 'commonjs' },
  },
  {
    files: ['rollup.config.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['test/**/*.cjs'],
    languageOptions: { globals: { ...globals.node, ...globals.jasmine } },
  },

  // TypeScript: the rules point at design problems that show as unpleasant
  // code. Concise idioms (`a || b`, `&&` as a value, truthiness tests of
  // strings) are fine.
  {
    files: ['**/*.ts'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      regexp.configs.recommended,
      stylistic.configs.customize({
        indent: 2,
        quotes: 'single',
        semi: true,
        braceStyle: '1tbs',
        commaDangle: 'always-multiline',
        arrowParens: true,
      }),
    ],
    plugins: { 'import-x': importX, sonarjs },
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Types that do not match reality: defensive checks, casts, gaps.
      '@typescript-eslint/prefer-nullish-coalescing': ['error', {
        ignorePrimitives: { string: true, boolean: true },
      }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/prefer-readonly': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      // Functions that do too much.
      'sonarjs/cognitive-complexity': ['error', 15],
      'max-depth': ['error', 4],
      '@typescript-eslint/max-params': ['error', { max: 4 }],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      // Repeated or roundabout code.
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-duplicated-branches': 'error',
      'sonarjs/no-collapsible-if': 'error',
      'no-else-return': ['error', { allowElseIf: false }],
      'no-lonely-if': 'error',
      'no-nested-ternary': 'error',
      // Hidden state and side effects.
      'no-param-reassign': ['error', { props: true }],
      'eqeqeq': ['error', 'always'],
      // Tangled modules.
      'import-x/no-cycle': 'error',
      'import-x/no-extraneous-dependencies': ['error', { packageDir: import.meta.dirname }],
      // Regexes: super-linear matching was the main class of bugs (B11).
      'regexp/no-super-linear-move': 'error',
      // Data tables pack several short items per line.
      '@stylistic/list-style': ['error', { overrides: { ArrayExpression: 'off' } }],
      '@stylistic/max-len': ['error', {
        code: 100,
        ignoreUrls: true,
        ignoreRegExpLiterals: true,
        ignoreStrings: true,
        ignoreTemplateLiterals: true,
      }],
    },
  },

  // The library itself. Node and DOM globals are already ruled out by
  // src/tsconfig.json (no types, ES2015 lib).
  {
    files: ['src/**/*.ts'],
    plugins: { 'es-x': esX },
    rules: {
      ...regexpsAfterEs2015,
      'import-x/no-extraneous-dependencies': ['error', {
        devDependencies: false,
        packageDir: import.meta.dirname,
      }],
      // Syntax that TypeScript lowers to ES2015 only with helper functions.
      'no-restricted-syntax': ['error', { selector: 'ObjectPattern > RestElement', message: 'Object rest needs a helper in ES2015.' }, { selector: 'ObjectExpression > SpreadElement', message: 'Object spread needs a helper in ES2015, use Object.assign().' }, { selector: ':function[async=true]', message: 'async needs a helper in ES2015.' }, { selector: 'PrivateIdentifier', message: '#private needs WeakMap helpers in ES2015, use `private`.' }],
    },
  },

  // Tests: a describe block is as long as its cases.
  {
    files: ['test/**/*.ts'],
    extends: [vitest.configs.recommended],
    rules: {
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      'max-lines-per-function': 'off',
    },
  },
);
