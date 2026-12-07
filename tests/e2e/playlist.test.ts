import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { URLS } from './vars.ts';

/** A recording that is missing or that the browser cannot decode only shows up by playing it. */
test('every song in the playlist plays on the full flight', async ({ sitePage, isMobile }) => {
  test.skip(isMobile, 'The recordings do not depend on the screen.');
  test.slow(); // it loads every recording, one after the other
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Board the full flight', async () => {
    await sitePage.goto(URLS.FULL_FLIGHT);
    await gatePage.waitForLoad();
    await gatePage.board.click();
    await flightPage.waitForLoad();
    expect(await flightPage.report()).toMatchObject({ kind: 'full' });
  });

  const songs = flightPage.songPlaces();
  expect(songs.length, 'songs in the playlist').toBeGreaterThan(0);
  for (const { title, place } of songs) {
    await test.step(`Slide to ${title}`, async () => {
      expect(place, `a moment on the flight when ${title} plays`).not.toBeNull();
      await flightPage.way.fill(String(Number(place)));
      await expect
        .poll(flightPage.report.bind(flightPage))
        .toMatchObject({ song: title, score: 'recorded' });
    });
  }
});
