import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { createFlight } from '../../../src/flight.ts';
import { songAt, TRACKS } from '../../../src/music.ts';
import { must } from '../../../src/must.ts';
import type { FlightReport } from '../../../src/types.ts';

/** In flight: the picture, the controls, and the report of what is drawn and heard. */
export class FlightPage {
  readonly page: Page;
  readonly view: Locator;
  readonly song: Locator;
  readonly caption: Locator;
  readonly controls: Locator;
  readonly play: Locator;
  readonly way: Locator;
  readonly change: Locator;
  readonly shade: Locator;
  readonly shadeIcon: Locator;
  readonly shadeLevel: Locator;
  readonly music: Locator;
  readonly musicIcon: Locator;
  readonly musicLevel: Locator;
  readonly plane: Locator;
  readonly planeIcon: Locator;
  readonly planeLevel: Locator;
  readonly people: Locator;
  readonly peopleIcon: Locator;
  readonly peopleLevel: Locator;
  readonly captain: Locator;
  readonly captainIcon: Locator;
  readonly captainLevel: Locator;

  constructor(page: Page) {
    this.page = page;
    this.view = page.getByTestId('view');
    this.song = page.getByTestId('song');
    this.caption = page.getByTestId('caption');
    this.controls = page.getByTestId('controls');
    this.play = page.getByTestId('controls-play');
    this.way = page.getByTestId('controls-way');
    this.change = page.getByTestId('controls-change');
    this.shade = page.getByTestId('controls-shade');
    this.shadeIcon = page.getByTestId('controls-shade-icon');
    this.shadeLevel = page.getByTestId('controls-shade-level');
    this.music = page.getByTestId('controls-music');
    this.musicIcon = page.getByTestId('controls-music-icon');
    this.musicLevel = page.getByTestId('controls-music-level');
    this.plane = page.getByTestId('controls-plane');
    this.planeIcon = page.getByTestId('controls-plane-icon');
    this.planeLevel = page.getByTestId('controls-plane-level');
    this.people = page.getByTestId('controls-people');
    this.peopleIcon = page.getByTestId('controls-people-icon');
    this.peopleLevel = page.getByTestId('controls-people-level');
    this.captain = page.getByTestId('controls-captain');
    this.captainIcon = page.getByTestId('controls-captain-icon');
    this.captainLevel = page.getByTestId('controls-captain-level');
  }

  /** In the air (or on the runway): boarded, with the controls out. */
  async waitForLoad(): Promise<void> {
    await expect(this.controls).toBeVisible();
    await expect(this.view).toBeVisible();
    const { mode } = await this.report();
    expect(mode, 'the mode after boarding').toBe('fly');
  }

  /** What the page says is going on: most of it is drawn or heard, so it is not in the page. */
  report(): Promise<FlightReport> {
    return this.page.evaluate(() => window.flightReport());
  }

  /** Drag down on the window, from a quarter to three quarters of the way down it. */
  async dragWindow({ touch }: { touch: boolean }): Promise<void> {
    const { window: box } = await this.report();
    const at = (part: number) => box.y + box.h * part;
    await this.#drag(box.x + box.w / 2, [0.25, 0.35, 0.45, 0.55, 0.65, 0.75].map(at), touch);
  }

  /** Drag an open upright slider's handle from its middle, to a quarter of the way down it. */
  async dragUp(slider: Locator, { touch }: { touch: boolean }): Promise<void> {
    await slider.fill('0.5');
    const box = must(await slider.boundingBox());
    const at = (part: number) => box.y + box.height * part;
    await this.#drag(box.x + box.width / 2, [0.5, 0.4, 0.3, 0.25].map(at), touch);
  }

  /** Straight up or down the page: with a finger on a phone, else the mouse. */
  async #drag(x: number, [start, ...ys]: Array<number>, touch: boolean): Promise<void> {
    if (touch) {
      // Playwright's touchscreen can only tap
      const cdp = await this.page.context().newCDPSession(this.page);
      const send = (
        type: 'touchStart' | 'touchMove' | 'touchEnd',
        touchPoints: Array<{ x: number; y: number }>,
      ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [{ x, y: must(start) }]);
      for (const y of ys) {
        await send('touchMove', [{ x, y }]);
      }
      await send('touchEnd', []);
    } else {
      await this.page.mouse.move(x, must(start));
      await this.page.mouse.down();
      for (const y of ys) {
        await this.page.mouse.move(x, y);
      }
      await this.page.mouse.up();
    }
  }

  /** A moment on the full flight, as a place on its slider, inside each song it has time for. */
  async songPlaces(): Promise<Array<{ title: string; place: string }>> {
    const { playlist: titles } = await this.report();
    const playlist = titles.map((title) => must(TRACKS.find((track) => track.title === title)));
    const flight = createFlight('full', 'savannah');
    const places = new Map<number, string>();
    for (let t = 20; t < flight.duration - 20; t += 5) {
      // far enough into the song that the slider's steps cannot land before it
      const { i, off } = songAt(playlist, t, flight.at(t).sky);
      if (!places.has(i) && off > 10) {
        places.set(i, (t / flight.duration).toFixed(3));
      }
    }
    return [...places].map(([i, place]) => ({ title: must(titles[i]), place }));
  }
}
