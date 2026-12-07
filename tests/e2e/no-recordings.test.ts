import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { URLS } from './vars.ts';

// the browser logs each recording this test blocks, and nothing else may fail
test.use({
  allowedErrors: [
    /^console error: Failed to load resource: net::ERR_FAILED \(\S+\/music\/[\w-]+\.mp3\)$/,
  ],
});

test('without the recordings, the generated score plays', async ({ sitePage, isMobile }) => {
  test.skip(isMobile, 'The music does not depend on the screen.');
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Block the recordings, and board', async () => {
    await sitePage.route('**/music/*.mp3', (route) => route.abort());
    await sitePage.goto(URLS.GATE);
    await gatePage.waitForLoad();
    await gatePage.board.click();
    await flightPage.waitForLoad();
  });

  await test.step('The generated score plays, and the flight goes on', async () => {
    await expect.poll(async () => (await flightPage.report()).score).toBe('generated');
    const { t } = await flightPage.report();
    await expect.poll(async () => (await flightPage.report()).t).toBeGreaterThan(t + 1);
    expect(await flightPage.report()).toMatchObject({ mode: 'fly', song: null });
  });
});
