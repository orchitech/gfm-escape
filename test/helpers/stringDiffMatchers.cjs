const { diffChars } = require('diff');

const TO_BE_TIP = ' Tip: To check for deep equality, use .toEqual() instead of .toBe().';

/**
 * Mark the differences between two strings inline, like `git diff --word-diff`:
 * `[-text-]` is only in the expected string, `{+text+}` only in the actual one.
 */
function markDiff(expected, actual) {
  return diffChars(expected, actual).map((part) => {
    if (part.added) {
      return `{+${part.value}+}`;
    }
    if (part.removed) {
      return `[-${part.value}-]`;
    }
    return part.value;
  }).join('');
}

/**
 * Replacement for the built-in toBe matcher that adds an inline diff to the
 * failure message when comparing two strings. Otherwise it behaves the same.
 */
const stringDiffMatchers = {
  toBe: (matchersUtil) => ({
    compare(actual, expected) {
      const pass = actual === expected;
      // Failing with pass === true can only happen with .not, hence isNot = pass.
      let message = matchersUtil.buildFailureMessage('toBe', pass, actual, expected);
      if (typeof expected === 'object') {
        message += TO_BE_TIP;
      } else if (!pass && typeof actual === 'string' && typeof expected === 'string') {
        message += `\nDiff ([-expected-] {+actual+}): ${markDiff(expected, actual)}`;
      }
      return { pass, message };
    },
  }),
};

beforeEach(() => {
  jasmine.addMatchers(stringDiffMatchers);
});
