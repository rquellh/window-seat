import { slug, TRACKS } from '../../src/music.ts';
import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { URLS } from './vars.ts';

/** A recording that is missing or that the browser cannot decode only shows up by playing it. */
test('every song plays on the full flight', async ({ sitePage, isMobile }) => {
  test.skip(isMobile, 'The recordings do not depend on the screen.');
  test.slow(); // it loads every recording, one after the other
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);
  const left = new Map(TRACKS.map((track) => [track.title, slug(track)]));

  // a flight may not have time for them all
  while (left.size > 0) {
    const before = left.size;

    await test.step('Board the full flight, with the songs not yet heard first', async () => {
      await sitePage.goto(URLS.FULL_FLIGHT([...left.values()]));
      await gatePage.waitForLoad();
      await gatePage.board.click();
      await flightPage.waitForLoad();
      expect(await flightPage.report()).toMatchObject({ kind: 'full' });
    });

    const places = await flightPage.songPlaces();
    for (const { title, place } of places.filter((song) => left.has(song.title))) {
      await test.step(`Slide to ${title}`, async () => {
        await flightPage.way.fill(String(Number(place)));
        await expect
          .poll(flightPage.report.bind(flightPage))
          .toMatchObject({ song: title, score: 'recorded' });
        left.delete(title);
      });
    }
    expect(left.size, 'songs not yet heard').toBeLessThan(before);
  }
});

test('songs download only when they are needed', async ({ sitePage, isMobile }) => {
  test.skip(isMobile, 'The recordings do not depend on the screen.');
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);
  const asked: Array<string> = [];
  sitePage.on('request', (request) => {
    const song = TRACKS.find((track) => request.url().endsWith(track.file));
    if (song) {
      asked.push(song.title);
    }
  });

  await test.step("At the gate, only the gate's song", async () => {
    await sitePage.goto(URLS.SHUFFLED);
    await gatePage.waitForLoad();
    const { playlist } = await flightPage.report();
    await expect.poll(() => asked).toEqual(playlist.slice(0, 1));
  });

  await test.step("On boarding, the breakthrough's too", async () => {
    await gatePage.board.click();
    await flightPage.waitForLoad();
    const { playlist } = await flightPage.report();
    await expect.poll(() => asked).toEqual(playlist.slice(0, 2));
    await expect.poll(async () => (await flightPage.report()).t).toBeGreaterThan(3);
    expect(asked).toEqual(playlist.slice(0, 2));
  });
});
