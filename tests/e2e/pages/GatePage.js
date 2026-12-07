import { expect } from '@playwright/test';

/** The boarding pass: the start card, which comes back as the Arrived card. */
export class GatePage {
  constructor(page) {
    this.page = page;
    this.document = page.locator('html'); // the page itself
    this.pass = page.getByTestId('pass');
    this.preview = page.getByTestId('pass-preview');
    this.full = page.getByTestId('pass-full');
    this.board = page.getByTestId('pass-board');
    this.arrived = page.getByTestId('pass-arrived');
    this.again = page.getByTestId('pass-again');
    this.credits = page.getByTestId('pass-credits');
    this.creditsToggle = page.getByTestId('pass-credits-toggle');
  }

  /** The scripts have run and the flight is waiting at the gate. */
  async waitForLoad() {
    await expect(this.board).toBeVisible();
    await this.page.waitForFunction(() => typeof window.flightReport === 'function');
    const mode = await this.page.evaluate(() => window.flightReport().mode);
    expect(mode, 'the mode before boarding').toBe('gate');
  }
}
