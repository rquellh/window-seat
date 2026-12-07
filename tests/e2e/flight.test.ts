import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { BREAKTHROUGH, SONGS, URLS } from './vars.ts';

/** The flight itself: boarding, the breakthrough, and landing, with the real picture and the real recordings. */
test.describe('Flight', () => {
  test('boarding starts the flight, the picture and the first song', async ({
    sitePage,
    isMobile,
  }) => {
    const gatePage = new GatePage(sitePage);
    const flightPage = new FlightPage(sitePage);

    await test.step('Board the preview', async () => {
      await sitePage.goto(URLS.GATE);
      await gatePage.waitForLoad();
      await gatePage.board.click();
      await flightPage.waitForLoad();
      await expect(gatePage.pass).toBeHidden();
    });

    await test.step('The flight moves, drawn in 3D', async () => {
      const start = await flightPage.report();
      expect(start).toMatchObject({ kind: 'preview', picture: '3d' });
      await expect.poll(async () => (await flightPage.report()).t).toBeGreaterThan(start.t + 1);
    });

    await test.step('The first song plays from its recording', async () => {
      await expect.poll(flightPage.report.bind(flightPage)).toMatchObject({
        song: SONGS.GATE,
        score: 'recorded',
        card: { song: SONGS.GATE, shown: !isMobile },
      });
    });

    if (isMobile) {
      await test.step('The card is out of view, so the name is on screen for a few seconds', async () => {
        await expect(flightPage.song).toContainText(SONGS.GATE);
        await expect(flightPage.song).toHaveCSS('opacity', '1');
        await expect(flightPage.song).toHaveCSS('opacity', '0');
      });
    }
  });

  test('the plane breaks through the clouds into Blue Skies', async ({ sitePage, isMobile }) => {
    test.skip(isMobile, 'What happens when does not depend on the screen.');
    const gatePage = new GatePage(sitePage);
    const flightPage = new FlightPage(sitePage);

    await test.step('Board just below the top of the clouds', async () => {
      await sitePage.goto(URLS.PREVIEW_AT(BREAKTHROUGH - 3));
      await gatePage.waitForLoad();
      await gatePage.board.click();
      await flightPage.waitForLoad();
      expect(await flightPage.report()).toMatchObject({ phase: 'cloud' });
    });

    await test.step('Fly up through them', async () => {
      await expect.poll(async () => (await flightPage.report()).t).toBeGreaterThan(BREAKTHROUGH);
      expect((await flightPage.report()).phase).toBe('climb');
      await expect
        .poll(flightPage.report.bind(flightPage))
        .toMatchObject({ phase: 'climb', song: SONGS.BREAKTHROUGH, score: 'recorded' });
    });
  });

  test('the plane lands, and can fly again from the start', async ({ sitePage, isMobile }) => {
    test.skip(isMobile, 'What happens when does not depend on the screen.');
    const gatePage = new GatePage(sitePage);
    const flightPage = new FlightPage(sitePage);

    await test.step('Board, and slide to just before the end', async () => {
      await sitePage.goto(URLS.GATE);
      await gatePage.waitForLoad();
      await gatePage.board.click();
      await flightPage.waitForLoad();
      await flightPage.way.fill('1');
    });

    await test.step('Arrive', async () => {
      await expect.poll(async () => (await flightPage.report()).mode).toBe('landed');
      await expect(gatePage.arrived).toBeVisible();
      await expect(gatePage.board).toBeHidden();
      await expect(flightPage.controls).toBeHidden();
    });

    await test.step('Fly again', async () => {
      await gatePage.again.click();
      await gatePage.waitForLoad();
      await gatePage.board.click();
      await flightPage.waitForLoad();
      await expect
        .poll(flightPage.report.bind(flightPage))
        .toMatchObject({ phase: 'boarding', song: SONGS.GATE, score: 'recorded' });
    });
  });
});
