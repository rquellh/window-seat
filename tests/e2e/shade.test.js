import { test, expect } from './fixtures.js';
import { FlightPage } from './pages/FlightPage.js';
import { GatePage } from './pages/GatePage.js';
import { URLS } from './vars.js';

/** The window is drawn, so only a real browser knows where it is; and a finger drags differently from a mouse. */
test('dragging on the window lowers the shade', async ({ sitePage, hasTouch }) => {
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Board', async () => {
    await sitePage.goto(URLS.GATE);
    await gatePage.waitForLoad();
    await gatePage.board.click();
    await flightPage.waitForLoad();
    expect((await flightPage.report()).shade).toBe(0);
  });

  await test.step('Drag half way down the window', async () => {
    await flightPage.dragWindow({ touch: hasTouch });
  });

  await test.step('The shade is half down, and so is its slider', async () => {
    await expect.poll(async () => (await flightPage.report()).shade).toBeCloseTo(0.5, 1);
    expect(Number(await flightPage.shade.inputValue())).toBeCloseTo(0.5, 1);
  });
});
