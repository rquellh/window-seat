import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** The boarding pass: the start card, which comes back as the Arrived card. */
export class GatePage {
  readonly page: Page;
  /** The page itself. */
  readonly document: Locator;
  readonly pass: Locator;
  readonly preview: Locator;
  readonly full: Locator;
  readonly board: Locator;
  readonly arrived: Locator;
  readonly again: Locator;
  readonly credits: Locator;
  readonly creditsToggle: Locator;

  constructor(page: Page) {
    this.page = page;
    this.document = page.locator('html');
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
  async waitForLoad(): Promise<void> {
    await expect(this.board).toBeVisible();
    await this.page.waitForFunction(() => typeof window.flightReport === 'function');
    const mode = await this.page.evaluate(() => window.flightReport!().mode);
    expect(mode, 'the mode before boarding').toBe('gate');
  }
}
