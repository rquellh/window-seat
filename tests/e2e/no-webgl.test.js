import { test, expect } from './fixtures.js';
import { FlightPage } from './pages/FlightPage.js';
import { GatePage } from './pages/GatePage.js';
import { SONGS, URLS } from './vars.js';

// three.js logs that it has no WebGL before the site falls back
test.use({ allowedErrors: [/^console error: THREE\.WebGLRenderer: .*WebGL context/] });

test('without WebGL it flies in 2D, with the song named on screen', async ({ sitePage, isMobile }) => {
  test.skip(isMobile, 'Falling back does not depend on the screen.');
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Make every canvas refuse WebGL, and board', async () => {
    await sitePage.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        return kind.includes('webgl') ? null : getContext.call(this, kind, ...rest);
      };
    });
    await sitePage.goto(URLS.GATE);
    await gatePage.waitForLoad();
    await gatePage.board.click();
    await flightPage.waitForLoad();
  });

  await test.step('It flies in 2D, and the first song plays', async () => {
    const start = await flightPage.report();
    expect(start.picture).toBe('2d');
    await expect.poll(async () => (await flightPage.report()).t).toBeGreaterThan(start.t + 1);
    await expect.poll(flightPage.report.bind(flightPage)).toMatchObject({ song: SONGS.GATE, score: 'recorded' });
  });

  await test.step('There is no card to name the song, so the name is on screen', async () => {
    await expect(flightPage.song).toContainText(SONGS.GATE);
    await expect(flightPage.song).toHaveCSS('opacity', '1');
  });
});
