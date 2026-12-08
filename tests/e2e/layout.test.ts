import type { Locator } from '@playwright/test';
import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { URLS } from './vars.ts';

/** How far an element's content runs past its right edge (0 when it fits). */
const overflow = (locator: Locator) =>
  locator.evaluate((element) => element.scrollWidth - element.clientWidth);

test.describe('Layout on the phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'These are the checks for a small screen.');

  test('the departures board and the controls fit on the screen', async ({ sitePage }) => {
    const gatePage = new GatePage(sitePage);
    const flightPage = new FlightPage(sitePage);

    await test.step('The departures board fits', async () => {
      await sitePage.goto(URLS.GATE);
      await gatePage.waitForLoad();
      await expect(gatePage.pass).toBeInViewport({ ratio: 1 });
      for (const choice of [...Object.values(gatePage.to), gatePage.board]) {
        await expect(choice).toBeInViewport({ ratio: 1 });
      }
    });

    await test.step('Nothing scrolls sideways', async () => {
      expect(await overflow(gatePage.pass), 'sideways scroll on the departures board').toBe(0);
      expect(await overflow(gatePage.document), 'sideways scroll at the gate').toBe(0);
    });

    await test.step('In flight, every control fits', async () => {
      await gatePage.board.click();
      await flightPage.waitForLoad();
      for (const control of [
        flightPage.play,
        flightPage.way,
        flightPage.shadeIcon,
        flightPage.musicIcon,
        flightPage.planeIcon,
        flightPage.peopleIcon,
        flightPage.captainIcon,
      ]) {
        await expect(control).toBeInViewport({ ratio: 1 });
      }
      for (const [icon, slider] of [
        [flightPage.musicIcon, flightPage.music],
        [flightPage.shadeIcon, flightPage.shade],
      ] as const) {
        await icon.click();
        await expect(slider).toBeInViewport({ ratio: 1 });
      }
      expect(await overflow(flightPage.controls), 'sideways scroll in the controls').toBe(0);
      expect(await overflow(gatePage.document), 'sideways scroll in flight').toBe(0);
    });
  });
});
