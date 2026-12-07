import { defineConfig, devices } from '@playwright/test';

const PORT = 8010;
// the installed Chrome, with its GPU: the picture is too slow to fly on without one
const chrome = { channel: 'chrome', launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] } };

export default defineConfig({
  outputDir: 'tests/out/results',
  reporter: [['list'], ['html', { outputFolder: 'tests/out/report', open: 'never' }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1, // each test needs the GPU to itself
  use: { baseURL: `http://127.0.0.1:${PORT}/`, trace: 'retain-on-failure' },
  webServer: { command: `python3 serve.py ${PORT}`, url: `http://127.0.0.1:${PORT}/`, stderr: 'ignore' },
  projects: [
    { name: 'desktop', testDir: 'tests/e2e', use: { ...chrome, viewport: { width: 1280, height: 800 } } },
    { name: 'phone', testDir: 'tests/e2e', use: { ...devices['Pixel 7'], ...chrome } },
    { name: 'sound', testDir: 'tests/sound', timeout: 240_000, use: chrome },
  ],
});
