import type { LinkTitleOptions, TextOptions } from './core/index.ts';

// The type makes sure that no option is missing here.
const OPTION_NAMES: Readonly<Record<keyof (TextOptions & LinkTitleOptions), true>> = {
  strikethrough: true,
  extAutolink: true,
  table: true,
  emphasisNonDelimiters: true,
  linkTitle: true,
};

/**
 * Throw on an option that does not exist, so that a misspelled one is not
 * silently ignored. TypeScript finds most of them, JavaScript none.
 */
export function checkOptionNames(options: object): void {
  const names = Object.keys(OPTION_NAMES);
  for (const name of Object.keys(options)) {
    if (names.indexOf(name) < 0) {
      throw new TypeError(`Unknown option '${name}', expected one of: ${names.join(', ')}.`);
    }
  }
}
