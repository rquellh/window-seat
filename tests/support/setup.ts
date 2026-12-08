// Runs before every integration test file: the matchers, and leaving the page, forgetting the visit, after each test.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { leavePage } from './mount.ts';

afterEach(() => {
  leavePage();
  localStorage.clear();
});
