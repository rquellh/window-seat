import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

// Size limits: the most lines in a file, the most lines in a function, the most
// paths through a function (its complexity), the most parameters, and the
// deepest nesting. New code stays inside them.
const limits = { lines: 1000, functionLines: 150, complexity: 30, params: 6, depth: 5 };
type Size = typeof limits;

const sizeRuleNames: Record<keyof Size, string> = {
  lines: 'max-lines',
  functionLines: 'max-lines-per-function',
  complexity: 'complexity',
  params: 'max-params',
  depth: 'max-depth',
};

/** One size rule's setting: an error past `max`. */
function atMost(max: number): ['error', { max: number }] {
  return ['error', { max }];
}

/** The lint rules that hold a file to the given sizes; a size left out keeps its limit. */
function sizeRules(size: Partial<Size>) {
  return Object.fromEntries(
    Object.entries(size).map(([name, max]) => [sizeRuleNames[name as keyof Size], atMost(max)]),
  );
}

// The rules come from Cloudflare's preset, and every rule it turns on is an error.
export default defineConfig({
  extends: [cloudflare],
  // oxlint reads these two from this file only, so they are passed along by hand.
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
  overrides: [
    // The whole page is wired up in one function. It should shrink, not grow.
    { files: ['src/app.ts'], rules: sizeRules({ functionLines: 290 }) },
    // In a test file one `describe` holds every test, so it is one long function.
    { files: ['**/*.test.ts', 'tests/**'], rules: { 'max-lines-per-function': 'off' } },
  ],
  rules: {
    ...sizeRules(limits),
    // Two files that import each other, directly or through others.
    'import/no-cycle': 'error',

    // Off in mission-to-the-moon too: how the code is laid out.
    curly: 'off',
    'typescript/array-type': 'off',
    'unicorn/numeric-separators-style': 'off',

    // Off there too: each of these asks for a different design.
    'typescript/no-non-null-assertion': 'off', // `list[i]!`, which noUncheckedIndexedAccess asks for
    'typescript/no-unsafe-type-assertion': 'off',
    'unicorn/consistent-function-scoping': 'off',
    'typescript/unbound-method': 'off',
    'no-console': 'off',
    '@nkzw/no-instanceof': 'off',
  },
});
