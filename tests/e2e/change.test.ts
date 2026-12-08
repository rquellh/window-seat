import { test, expect } from './fixtures.ts';
import { FlightPage } from './pages/FlightPage.ts';
import { GatePage } from './pages/GatePage.ts';
import { URLS } from './vars.ts';

test('you can change flights on the way', async ({ sitePage }) => {
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Fly toward Savannah', async () => {
    await sitePage.goto(URLS.PREVIEW_AT(80));
    await gatePage.waitForLoad();
    await gatePage.board.click();
    await flightPage.waitForLoad();
    await expect(gatePage.pass).toBeHidden();
  });

  await test.step('The departures board fits above the controls', async () => {
    await flightPage.change.click();
    await expect(gatePage.board).toBeInViewport({ ratio: 1 });
    await expect(gatePage.to.savannah).toBeChecked();
  });

  await test.step('Change to Tromsø, and it flies from the gate with music', async () => {
    await gatePage.to.tromso.check();
    await gatePage.board.click();
    await expect.poll(async () => (await flightPage.report()).mode).toBe('fly');
    await expect(gatePage.cover).toBeHidden();
    await expect.poll(async () => (await flightPage.report()).score).toBe('recorded');
    const { route, t, picture } = await flightPage.report();
    expect({ route, picture }).toEqual({ route: 'tromso', picture: '3d' });
    expect(t).toBeLessThan(60);
  });
});
