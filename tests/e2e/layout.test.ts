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

  test('the boarding pass and the controls fit on the screen', async ({ sitePage }) => {
    const gatePage = new GatePage(sitePage);
    const flightPage = new FlightPage(sitePage);

    await test.step('The boarding pass fits', async () => {
      await sitePage.goto(URLS.GATE);
      await gatePage.waitForLoad();
      await expect(gatePage.pass).toBeInViewport({ ratio: 1 });
      await expect(gatePage.board).toBeInViewport({ ratio: 1 });
    });

    await test.step('It still fits with the music credits open', async () => {
      await gatePage.creditsToggle.click();
      await expect(gatePage.credits).toHaveAttribute('open');
      await expect(gatePage.pass).toBeInViewport({ ratio: 1 });
      expect(await overflow(gatePage.pass), 'sideways scroll in the boarding pass').toBe(0);
      expect(await overflow(gatePage.document), 'sideways scroll at the gate').toBe(0);
    });

    await test.step('In flight, every control fits', async () => {
      await gatePage.board.click();
      await flightPage.waitForLoad();
      for (const control of [
        flightPage.play,
        flightPage.way,
        flightPage.shade,
        flightPage.music,
        flightPage.plane,
        flightPage.people,
        flightPage.captain,
      ]) {
        await expect(control).toBeInViewport({ ratio: 1 });
      }
      expect(await overflow(flightPage.controls), 'sideways scroll in the controls').toBe(0);
      expect(await overflow(gatePage.document), 'sideways scroll in flight').toBe(0);
    });
  });
});
