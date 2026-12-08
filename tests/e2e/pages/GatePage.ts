import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { RouteId } from '../../../src/types.ts';

/** The departures board: the start card, which comes back as the Arrived card. */
export class GatePage {
  readonly page: Page;
  /** The page itself. */
  readonly document: Locator;
  readonly pass: Locator;
  /** The row of each route. */
  readonly to: Record<RouteId, Locator>;
  readonly preview: Locator;
  readonly full: Locator;
  readonly board: Locator;
  readonly arrived: Locator;
  readonly cover: Locator;
  readonly again: Locator;

  constructor(page: Page) {
    this.page = page;
    this.document = page.locator('html');
    this.pass = page.getByTestId('pass');
    this.to = {
      savannah: page.getByTestId('pass-to-savannah'),
      tromso: page.getByTestId('pass-to-tromso'),
      juneau: page.getByTestId('pass-to-juneau'),
    };
    this.preview = page.getByTestId('pass-preview');
    this.full = page.getByTestId('pass-full');
    this.board = page.getByTestId('pass-board');
    this.arrived = page.getByTestId('pass-arrived');
    this.cover = page.getByTestId('cover');
    this.again = page.getByTestId('pass-again');
  }

  /** The scripts have run and the flight is waiting at the gate. */
  async waitForLoad(): Promise<void> {
    await expect(this.cover).toBeHidden();
    await expect(this.board).toBeVisible();
    await this.page.waitForFunction(() => typeof window.flightReport === 'function');
    const mode = await this.page.evaluate(() => window.flightReport().mode);
    expect(mode, 'the mode before boarding').toBe('gate');
  }
}
