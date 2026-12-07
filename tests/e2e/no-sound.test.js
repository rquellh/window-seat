import { test, expect } from './fixtures.js';
import { FlightPage } from './pages/FlightPage.js';
import { GatePage } from './pages/GatePage.js';
import { URLS } from './vars.js';

/** The integration tests fake the sound, so only here does the real one fail. */
test('when the sound cannot start, the pass says so and stays at the gate', async ({ sitePage, isMobile }) => {
  test.skip(isMobile, 'The sound does not depend on the screen.');
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Break the sound, and board', async () => {
    await sitePage.addInitScript(() => {
      window.AudioContext = class { constructor() { throw new Error('No sound'); } };
    });
    await sitePage.goto(URLS.GATE);
    await gatePage.waitForLoad();
    await gatePage.board.click();
  });

  await test.step('It says so, at the gate', async () => {
    await expect(gatePage.board).toHaveText('Sound could not start. Try again');
    await expect(flightPage.controls).toBeHidden();
    expect((await flightPage.report()).mode).toBe('gate');
  });
});
