import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { SONGS, URLS } from './vars.ts';

// three.js logs that it has no WebGL before the site falls back
test.use({ allowedErrors: [/^console error: THREE\.WebGLRenderer: .*WebGL context/] });

test('without WebGL it flies in 2D, with the song named by the Music slider', async ({
  sitePage,
  isMobile,
}) => {
  test.skip(isMobile, 'Falling back does not depend on the screen.');
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Make every canvas refuse WebGL, and board', async () => {
    await sitePage.addInitScript(() => {
      const canvas = HTMLCanvasElement.prototype;
      canvas.getContext = new Proxy(canvas.getContext, {
        apply: (getContext, self: HTMLCanvasElement, args: [kind: string, options?: unknown]) =>
          args[0].includes('webgl') ? null : getContext.call(self, ...args),
      });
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
    await expect
      .poll(flightPage.report.bind(flightPage))
      .toMatchObject({ song: SONGS.GATE, score: 'recorded' });
  });

  await test.step('There is no card, but the Music control names the song', async () => {
    await flightPage.musicIcon.click();
    await expect(flightPage.song).toBeInViewport({ ratio: 1 });
    await expect(flightPage.song).toContainText(SONGS.GATE);
  });
});
