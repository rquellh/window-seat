// Runs before every integration test file: the matchers, and leaving the page after each test.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { leavePage } from './mount.js';

afterEach(leavePage);
