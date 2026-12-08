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
  readonly shade: Locator;
  readonly music: Locator;
  readonly plane: Locator;
  readonly people: Locator;
  readonly captain: Locator;

  constructor(page: Page) {
    this.page = page;
    this.view = page.getByTestId('view');
    this.song = page.getByTestId('song');
    this.caption = page.getByTestId('caption');
    this.controls = page.getByTestId('controls');
    this.play = page.getByTestId('controls-play');
    this.way = page.getByTestId('controls-way');
    this.shade = page.getByTestId('controls-shade');
    this.music = page.getByTestId('controls-music');
    this.plane = page.getByTestId('controls-plane');
    this.people = page.getByTestId('controls-people');
    this.captain = page.getByTestId('controls-captain');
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

  /** Drag down on the window, from a quarter to three quarters of the way down it: a finger on a phone, else the mouse. */
  async dragWindow({ touch }: { touch: boolean }): Promise<void> {
    const { window: box } = await this.report();
    const x = box.x + box.w / 2;
    const start = box.y + box.h * 0.25;
    const ys = [0.35, 0.45, 0.55, 0.65, 0.75].map((part) => box.y + box.h * part);
    if (touch) {
      // Playwright's touchscreen can only tap
      const cdp = await this.page.context().newCDPSession(this.page);
      const send = (
        type: 'touchStart' | 'touchMove' | 'touchEnd',
        touchPoints: Array<{ x: number; y: number }>,
      ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [{ x, y: start }]);
      for (const y of ys) {
        await send('touchMove', [{ x, y }]);
      }
      await send('touchEnd', []);
    } else {
      await this.page.mouse.move(x, start);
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
    const flight = createFlight('full');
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
