import type { Locator } from '@playwright/test';
import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { URLS } from './vars.ts';

const width = (locator: Locator) =>
  locator.evaluate((element) => element.getBoundingClientRect().width);

/** Only a real browser can lay a slider out upright, and drag it. */
test('the sliders over the icons and the flight line work', async ({ sitePage, hasTouch }) => {
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Board', async () => {
    await sitePage.goto(URLS.GATE);
    await gatePage.waitForLoad();
    await gatePage.board.click();
    await flightPage.waitForLoad();
  });

  await test.step('Dragging up turns the music up, and fills its line', async () => {
    await flightPage.musicIcon.click();
    const bar = await flightPage.controls.boundingBox();
    await flightPage.dragUp(flightPage.music, { touch: hasTouch });
    const level = Number(await flightPage.music.inputValue());
    expect(level).toBeGreaterThan(0.7);
    expect(level).toBeLessThan(1);
    expect(await width(flightPage.musicLevel)).toBeCloseTo(40 * level, 0);
    expect(await flightPage.controls.boundingBox(), 'the room the controls take').toEqual(bar);
  });

  await test.step('Dragging up raises the shade, and its line follows', async () => {
    await flightPage.shadeIcon.click();
    await expect(flightPage.music).toBeHidden();
    await flightPage.dragUp(flightPage.shade, { touch: hasTouch });
    const { shade } = await flightPage.report();
    expect(shade).toBeGreaterThan(0);
    expect(shade).toBeLessThan(0.3);
    expect(await width(flightPage.shadeLevel)).toBeCloseTo(40 * shade, 0);
  });

  await test.step('A click on the plane itself does not pause', async () => {
    await flightPage.way.fill('0.5');
    await flightPage.way.click(); // in its middle
    expect((await flightPage.report()).mode).toBe('fly');
    expect((await flightPage.report()).t).toBeGreaterThan(85);
  });
});
