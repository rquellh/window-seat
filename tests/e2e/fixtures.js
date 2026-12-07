import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  // Patterns for the errors a test causes on purpose. A spec that blocks something sets this with test.use().
  allowedErrors: [[], { option: true }],

  // A page that shows but logs an error is still broken, so the page every test gets is watched.
  sitePage: async ({ page, allowedErrors }, use) => {
    const problems = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console error: ${message.text()} (${message.location().url})`);
    });
    page.on('pageerror', (error) => problems.push(`uncaught error: ${error.message}`));

    await use(page);

    const unexpected = problems.filter((problem) => !allowedErrors.some((allowed) => allowed.test(problem)));
    expect(unexpected, 'The page logged errors').toEqual([]);
  },
});

export { expect };
