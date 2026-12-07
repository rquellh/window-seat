import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.js'], environment: 'node' } },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.js'],
          environment: 'jsdom',
          environmentOptions: { jsdom: { url: 'http://localhost:8000/' } },
          setupFiles: ['tests/support/setup.js'],
        },
      },
    ],
  },
});
