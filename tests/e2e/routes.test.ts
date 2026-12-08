import { must } from '../../src/must.ts';
import { ROUTE_IDS } from '../../src/routes.ts';
import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { URLS } from './vars.ts';

// the picture of each route has shaders of its own, which log an error if they do not compile
test('every flight can be chosen, boarded and flown', async ({ sitePage, isMobile }) => {
  test.skip(isMobile, 'Where you fly does not depend on the screen.');
  test.slow(); // one flight after another
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  for (const [i, route] of ROUTE_IDS.entries()) {
    const before = must(ROUTE_IDS.at(i - 1));

    await test.step(`Choose ${route} instead of ${before}, and the board stays the same size`, async () => {
      await sitePage.goto(URLS.GATE_TO(before));
      await gatePage.waitForLoad();
      const size = await gatePage.pass.boundingBox();
      await gatePage.to[route].check();
      await expect.poll(async () => (await flightPage.report()).route).toBe(route);
      expect(await gatePage.pass.boundingBox()).toEqual(size);
    });

    await test.step('Board, and see it from above the clouds and on landing', async () => {
      await gatePage.board.click();
      await flightPage.waitForLoad();
      // early in each phase, as the flight goes on while a slow machine draws it
      for (const [place, phase] of [
        ['0.54', 'cruise2'],
        ['0.83', 'final'],
      ] as const) {
        await flightPage.way.fill(place);
        const { t } = await flightPage.report();
        await expect
          .poll(async () => (await flightPage.report()).t, 'the flight goes on')
          .toBeGreaterThan(t);
        expect(await flightPage.report()).toMatchObject({ route, picture: '3d', phase });
      }
    });
  }
});
